import { Hammer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { NAV_ITEMS } from '@/config/routes';
import { EmptyState } from '@/design-system/components/EmptyState';

/** Stand-in for screens built in later phases. */
export function PlaceholderPage() {
    const { t } = useTranslation();
    const { pathname } = useLocation();
    const item = NAV_ITEMS.find((i) => i.path === pathname);

    return (
        <div>
            <h1 className="text-xl font-semibold">{item ? t(item.labelKey) : ''}</h1>
            <EmptyState
                icon={Hammer}
                title={t('page.comingSoon')}
                hint={t('page.comingSoonHint')}
            />
        </div>
    );
}
