import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from './App';

describe('App shell', () => {
    it('shows the brand, grouped navigation and the theme switch', () => {
        render(
            <MemoryRouter initialEntries={['/']}>
                <App />
            </MemoryRouter>,
        );
        expect(screen.getAllByText('Vantage').length).toBeGreaterThan(0);
        expect(screen.getByText('Intelligence')).toBeInTheDocument();
        expect(screen.getAllByText('Overview').length).toBeGreaterThan(0);
        expect(screen.getByRole('radiogroup', { name: 'Theme' })).toBeInTheDocument();
    });

    it('opens a screen from the menu path', () => {
        render(
            <MemoryRouter initialEntries={['/branches']}>
                <App />
            </MemoryRouter>,
        );
        expect(screen.getByRole('heading', { level: 1, name: 'Branches' })).toBeInTheDocument();
        expect(screen.getByText('Coming in a later phase')).toBeInTheDocument();
    });
});
