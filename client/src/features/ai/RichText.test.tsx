import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RichText } from './RichText';

const ANSWER = [
    'Lakeside Toyota needs the most help.',
    '**What the numbers say**',
    '- Conversion is **7.6%**',
    '- 6 cars from 79 leads',
    '**What to do**',
    '1. Branch manager reviews follow-up <b>x</b>',
    '2. Finance desk clears approvals',
].join('\n');

describe('answer text', () => {
    it('shows bold, bullets and numbered steps properly, with no stray symbols', () => {
        const { container } = render(<RichText text={ANSWER} />);
        expect(container.querySelectorAll('ul li')).toHaveLength(2);
        expect(container.querySelectorAll('ol li')).toHaveLength(2);
        expect(container.querySelectorAll('strong')).toHaveLength(3);
        expect(container.textContent).not.toContain('*');
        expect(container.querySelector('b')).toBeNull(); // text is never parsed as HTML
    });
});
