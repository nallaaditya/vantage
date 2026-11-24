import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import '@/i18n';
import { ToastHost } from '@/design-system/components/ToastHost';
import { ApiError } from '../api/client';
import { toast } from './toast';
import { useToastStore } from './toast-store';

describe('toast service', () => {
    beforeEach(() => useToastStore.setState({ toasts: [] }));

    it('shows an API error in the user language with its request id', () => {
        render(<ToastHost />);
        act(() =>
            toast.error(new ApiError(400, 'FILE_UNREADABLE', 'errors.FILE_UNREADABLE', 'req-9')),
        );
        expect(screen.getByText(/could not read that file/i)).toBeInTheDocument();
        expect(screen.getByText(/req-9/)).toBeInTheDocument();
    });

    it('falls back to a generic message for unknown errors and keeps at most four', () => {
        render(<ToastHost />);
        act(() => {
            toast.error(new Error('boom'));
            for (let i = 0; i < 6; i++) toast.success('state.loading');
        });
        expect(useToastStore.getState().toasts).toHaveLength(4);
        expect(screen.queryByText('boom')).not.toBeInTheDocument();
    });
});
