import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const LANGUAGE_NAMES = {
    en: 'English',
    hi: 'Hindi',
    ja: 'Japanese',
    de: 'German',
    zh: 'Simplified Chinese',
    fr: 'French',
    ko: 'Korean',
    es: 'Spanish',
} as const;
export type LanguageCode = keyof typeof LANGUAGE_NAMES;

const language = z
    .enum(Object.keys(LANGUAGE_NAMES) as [LanguageCode, ...LanguageCode[]])
    .default('en');

export const briefingBody = z.object({
    branchId: z.string().min(1).optional(),
    repId: z.string().min(1).optional(),
    language,
});
export class BriefingBodyDto extends createZodDto(briefingBody) {}

export const askBody = z.object({
    question: z.string().trim().min(2).max(500),
    /** Earlier turns of this conversation, oldest first */
    history: z
        .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(2000) }))
        .max(6)
        .default([]),
    language,
});
export class AskBodyDto extends createZodDto(askBody) {}

export class AiStatusDto extends createZodDto(
    z.object({
        configured: z.boolean(),
        provider: z.enum(['groq', 'gemini']).nullable(),
        model: z.string().nullable(),
    }),
) {}

export class AiAnswerDto extends createZodDto(
    z.object({
        text: z.string(),
        provider: z.enum(['groq', 'gemini']),
        model: z.string(),
        asOf: z.string(),
        basedOn: z.array(z.string()).describe('Data sections the model was given'),
        unverified: z
            .array(z.string())
            .describe('Figures in the answer that are not in the supplied data'),
        cached: z.boolean(),
    }),
) {}
