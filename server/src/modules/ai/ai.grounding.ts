/**
 * The model is told to use only the supplied facts. This checks it: every figure in the answer should
 * appear in the facts. Figures that do not (a sum the model worked out, or a slip) come back so the app
 * can mark the answer as partly unverified rather than present it as certain.
 */
const NUMBER = /\d[\d,]*(?:\.\d+)?/g;

const normalise = (raw: string): string => raw.replace(/,/g, '').replace(/\.0+$/, '');

export function numbersIn(text: string): string[] {
    return (text.match(NUMBER) ?? []).map(normalise);
}

export function unverifiedFigures(answer: string, facts: string, max = 5): string[] {
    const known = new Set(numbersIn(facts));
    const out: string[] = [];
    for (const n of numbersIn(answer)) {
        // small counts such as "3 branches" or list numbers are ordinary words, not claims
        if (!n.includes('.') && Number(n) <= 10) continue;
        if (!known.has(n) && !out.includes(n)) out.push(n);
        if (out.length === max) break;
    }
    return out;
}
