import { Fragment } from 'react';

/** The model bolds with **asterisks**: show it as bold, never as stray symbols. */
function inline(text: string) {
    return text
        .split(/\*\*(.+?)\*\*/g)
        .map((part, i) =>
            i % 2 ? (
                <strong key={i}>{part}</strong>
            ) : (
                <Fragment key={i}>{part.replace(/\*+/g, '')}</Fragment>
            ),
        );
}

type Kind = 'p' | 'ul' | 'ol';
const BULLET = /^[-•*]\s+/;
const NUMBER = /^\d+[.)]\s+/;

/** Paragraphs, "- " bullets and "1. " steps from a plain-text answer. Nothing is parsed as HTML. */
export function RichText({ text }: { text: string }) {
    const blocks: Array<{ kind: Kind; lines: string[] }> = [];
    for (const raw of text.split('\n')) {
        const line = raw.trim().replace(/^#+\s*/, '');
        if (!line) continue;
        const kind: Kind = BULLET.test(line) ? 'ul' : NUMBER.test(line) ? 'ol' : 'p';
        const body = line.replace(BULLET, '').replace(NUMBER, '');
        const last = blocks[blocks.length - 1];
        if (kind !== 'p' && last?.kind === kind) last.lines.push(body);
        else blocks.push({ kind, lines: [body] });
    }
    return (
        <div className="flex flex-col gap-2">
            {blocks.map((b, i) =>
                b.kind === 'p' ? (
                    <p key={i}>{inline(b.lines[0])}</p>
                ) : b.kind === 'ul' ? (
                    <ul key={i} className="list-disc space-y-1 pl-5">
                        {b.lines.map((l, j) => (
                            <li key={j}>{inline(l)}</li>
                        ))}
                    </ul>
                ) : (
                    <ol key={i} className="list-decimal space-y-1 pl-5">
                        {b.lines.map((l, j) => (
                            <li key={j}>{inline(l)}</li>
                        ))}
                    </ol>
                ),
            )}
        </div>
    );
}
