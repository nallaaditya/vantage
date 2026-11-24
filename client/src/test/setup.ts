import '@testing-library/jest-dom/vitest';
import { createElement } from 'react';
import { vi } from 'vitest';
import '@/i18n';

// jsdom has no layout, canvas or media queries: provide the minimum the app touches.
if (!window.matchMedia) {
    window.matchMedia = (query: string) =>
        ({
            matches: false,
            media: query,
            onchange: null,
            addEventListener: () => {},
            removeEventListener: () => {},
            addListener: () => {},
            removeListener: () => {},
            dispatchEvent: () => false,
        }) as MediaQueryList;
}

class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub;

// ECharts needs a real canvas; tests only care that the chart is mounted with its label.
vi.mock('@/design-system/charts/EChart', () => ({
    default: ({ ariaLabel }: { ariaLabel: string }) =>
        createElement('div', { role: 'img', 'aria-label': ariaLabel }),
}));
