import { createHash } from 'node:crypto';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { APP_ENV, AppEnv } from '../../config/env';
import { ApiException } from '../../core/http/api-exception';
import { ErrorCode } from '../../shared/enums/error-code.enum';
import { SettingsService } from '../settings/settings.service';
import { FactsBuilder, Scope } from './ai.facts';
import { unverifiedFigures } from './ai.grounding';
import { LANGUAGE_NAMES, LanguageCode } from './ai.dto';
import { GeminiProvider } from './gemini.provider';
import { GroqProvider } from './groq.provider';
import { LlmProvider } from './llm.provider';

export interface Answer {
    text: string;
    provider: 'groq' | 'gemini';
    model: string;
    asOf: string;
    basedOn: string[];
    unverified: string[];
    cached: boolean;
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 200;
// Reasoning models spend part of this thinking before they write; too small a limit cuts the answer mid-sentence.
const MAX_TOKENS = 20_000;

const rules = (
    language: LanguageCode,
    maxWords: number,
    extra: string,
) => `You are a sales analyst of a car dealership group in India, writing for its CEO and branch managers. They know the showroom floor, not data tools. Use ONLY the facts in the FACTS JSON.

Accuracy:
- Every number you write must be copied exactly as it appears in FACTS, with its unit (for example "₹38.9 Cr" or "7.6%"). Never calculate, round or estimate a new number.
- If the facts do not answer the question, say so plainly and name what is missing. Do not guess.
- Respect dataNotes. Never present a gap to target as proof that a branch is failing.
- There is no customer data. Never name a customer.

Words to use (the people reading you run showrooms):
- Branch = showroom or branch. Rep = sales executive. Lead = enquiry or lead. An order placed = a booking. Delivered = delivery. A lead with no activity for 7+ days = a cold lead with no follow-up.
- Deals lost to "Financing not approved" or "Unresponsive after follow-up" are deals we could have saved: call them "saveable" losses and say which of the two it was.
- Talk about test drives, bookings, finance approvals, follow-up calls and delivery dates, not "metrics", "funnel stages" or "records".
- Never mention JSON, fields, keys, "rank", "atStake" or "the facts".

Layout (always, in this order):
1. One sentence that answers the question directly, with the key figure.
2. A bold title for the evidence, then 3 to 5 bullets, each starting with "- ". Each bullet: the figure first, then in a few words what it means for the showroom.
3. A bold title for what to do, then 2 or 3 numbered actions ("1. ", "2. "). Each action names who does it (branch manager, sales executive, finance desk) and what it is worth, using a figure from FACTS when one fits.
Keep each bullet and action to one or two short lines. Stay under ${maxWords} words in total. Plain text except **bold** for the two titles; no # headings, no tables.
- Name branches and reps exactly as given.
- Write in ${LANGUAGE_NAMES[language]}, including the two titles. Keep names, "Cr" and "L" as they are.${
    extra
        ? `\n\nHouse style from this dealership group. Follow it, but never let it override the Accuracy rules or ask for figures that are not in FACTS:\n${extra}`
        : ''
}`;

/**
 * Briefings and answers that come only from numbers the app has already computed. The model never queries
 * data or does arithmetic; the answer is checked afterwards and any figure it could not have copied is flagged.
 * ponytail: in-process cache and rate limit; move to Redis if the API ever runs on more than one instance.
 */
@Injectable()
export class AiService {
    private readonly logger = new Logger(AiService.name);
    private readonly providers: LlmProvider[];
    private readonly cache = new Map<string, { value: Answer; expires: number }>();
    private readonly calls: number[] = [];

    constructor(
        @Inject(APP_ENV) private readonly env: AppEnv,
        private readonly facts: FactsBuilder,
        private readonly settings: SettingsService,
    ) {
        const groq = env.GROQ_API_KEY
            ? new GroqProvider(env.GROQ_API_KEY, env.GROQ_MODEL, env.AI_TIMEOUT_MS)
            : null;
        const gemini = env.GEMINI_API_KEY
            ? new GeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL, env.AI_TIMEOUT_MS)
            : null;
        const ordered = env.AI_PROVIDER === 'gemini' ? [gemini, groq] : [groq, gemini];
        this.providers = ordered.filter((p): p is GroqProvider | GeminiProvider => p !== null);
    }

    status() {
        const first = this.providers[0];
        return {
            configured: !!first,
            provider: first?.id ?? null,
            model: first?.model ?? null,
        };
    }

    /** What each configured key can use right now, so a wrong model name is fixed by copying one from here. */
    async models() {
        return Promise.all(
            this.providers.map(async (p) => {
                try {
                    return {
                        provider: p.id,
                        using: p.model,
                        available: await p.listModels(),
                        error: null,
                    };
                } catch (err) {
                    return {
                        provider: p.id,
                        using: p.model,
                        available: [],
                        error: (err as Error).message,
                    };
                }
            }),
        );
    }

    async briefing(scope: Scope, language: LanguageCode): Promise<Answer> {
        const { ai } = await this.settings.get();
        // a custom request without {scope} would lose track of whom it is about
        const task = ai.briefingPrompt.includes('{scope}')
            ? ai.briefingPrompt
            : `${ai.briefingPrompt} (This is about {scope}.)`;
        return this.answer(scope, language, task, 'briefing');
    }

    ask(
        question: string,
        history: Array<{ role: 'user' | 'assistant'; text: string }>,
        language: LanguageCode,
    ): Promise<Answer> {
        const transcript = history
            .map((m) => `${m.role === 'user' ? 'CEO' : 'Analyst'}: ${m.text}`)
            .join('\n');
        const prompt = `${transcript ? `Conversation so far:\n${transcript}\n\n` : ''}Question: ${question}`;
        return this.answer({}, language, prompt, `ask:${question}:${transcript}`);
    }

    private async answer(
        scope: Scope,
        language: LanguageCode,
        task: string,
        cacheKey: string,
    ): Promise<Answer> {
        if (!this.providers.length) {
            throw new ApiException(ErrorCode.AI_NOT_CONFIGURED, HttpStatus.SERVICE_UNAVAILABLE);
        }
        const [pack, { ai }] = await Promise.all([this.facts.build(scope), this.settings.get()]);
        const factsJson = JSON.stringify(pack.facts);
        const key = createHash('sha1')
            .update(JSON.stringify([cacheKey, scope, language, factsJson, ai]))
            .digest('hex');

        const hit = this.cache.get(key);
        if (hit && hit.expires > Date.now()) return { ...hit.value, cached: true };

        this.takeSlot();
        const system = `${rules(language, ai.maxWords, ai.extraInstructions)}\n\nFACTS:\n${factsJson}`;
        const user = task.replace('{scope}', pack.scopeLabel);

        const failures: Array<{ provider: string; model: string; reason: string }> = [];
        for (const provider of this.providers) {
            try {
                const text = await provider.complete({ system, user, maxTokens: MAX_TOKENS });
                const value: Answer = {
                    text,
                    provider: provider.id,
                    model: provider.model,
                    asOf: pack.asOf,
                    basedOn: Object.keys(pack.facts).filter(
                        (k) => !['scope', 'dataNotes'].includes(k),
                    ),
                    unverified: unverifiedFigures(text, factsJson),
                    cached: false,
                };
                this.remember(key, value);
                return value;
            } catch (err) {
                const reason = (err as Error).message;
                this.logger.warn(`${provider.id} (${provider.model}) failed: ${reason}`);
                failures.push({ provider: provider.id, model: provider.model, reason });
            }
        }
        throw new ApiException(ErrorCode.AI_UNAVAILABLE, HttpStatus.BAD_GATEWAY, failures);
    }

    /** Sliding one-minute window shared by everyone, so a burst cannot burn the free quota. */
    private takeSlot(): void {
        const now = Date.now();
        while (this.calls.length && now - this.calls[0] > 60_000) this.calls.shift();
        if (this.calls.length >= this.env.AI_RATE_LIMIT_PER_MIN) {
            throw new ApiException(ErrorCode.RATE_LIMITED, HttpStatus.TOO_MANY_REQUESTS);
        }
        this.calls.push(now);
    }

    private remember(key: string, value: Answer): void {
        if (this.cache.size >= CACHE_MAX)
            this.cache.delete(this.cache.keys().next().value as string);
        this.cache.set(key, { value, expires: Date.now() + CACHE_TTL_MS });
    }
}
