import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RichText } from './RichText';

describe('answer text', () => {
    it('shows **bold** as bold and "- " lines as a list, with no stray symbols', () => {
        const { container } = render(
            <RichText
                text={
                    '**Lakeside Toyota** needs help.\n- Conversion is **7.6%**\n- 6 cars from 79 leads\nNext step: review follow-up. <b>x</b>'
                }
            />,
        );
        expect(screen.getAllByRole('listitem')).toHaveLength(2);
        expect(container.querySelectorAll('strong')).toHaveLength(2);
        expect(container.textContent).not.toContain('*');
        expect(container.querySelector('b')).toBeNull(); // text is never parsed as HTML
    });
});
