import { Fragment } from 'react';

/** The model sometimes bolds with **asterisks** even when told not to: show it as bold, never as stray symbols. */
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

/** Paragraphs and "- " bullets from a plain-text answer. Nothing is parsed as HTML. */
export function RichText({ text }: { text: string }) {
    const blocks: Array<{ bullets: boolean; lines: string[] }> = [];
    for (const raw of text.split('\n')) {
        const line = raw.trim().replace(/^#+\s*/, '');
        if (!line) continue;
        const bullet = /^[-•*]\s+/.test(line);
        const last = blocks[blocks.length - 1];
        if (last && last.bullets === bullet && bullet)
            last.lines.push(line.replace(/^[-•*]\s+/, ''));
        else
            blocks.push({
                bullets: bullet,
                lines: [bullet ? line.replace(/^[-•*]\s+/, '') : line],
            });
    }
    return (
        <div className="flex flex-col gap-2">
            {blocks.map((b, i) =>
                b.bullets ? (
                    <ul key={i} className="list-disc space-y-1 pl-5">
                        {b.lines.map((l, j) => (
                            <li key={j}>{inline(l)}</li>
                        ))}
                    </ul>
                ) : (
                    <p key={i}>{inline(b.lines[0])}</p>
                ),
            )}
        </div>
    );
}
