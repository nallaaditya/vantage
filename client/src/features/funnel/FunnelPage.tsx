import { useTranslation } from 'react-i18next';
import { FilterBar } from '@/features/filters/FilterBar';
import { useDashboardQuery } from '@/shared/filters/useDashboardQuery';
import { FunnelPanel } from './FunnelPanel';

export function FunnelPage() {
    const { t } = useTranslation();
    const query = useDashboardQuery();
    return (
        <div className="flex flex-col gap-4">
            <div>
                <h1 className="text-xl font-semibold">{t('funnel.title')}</h1>
                <p className="text-muted">{t('funnel.subtitle')}</p>
            </div>
            <FilterBar query={query} />
            <FunnelPanel query={query} />
        </div>
    );
}
