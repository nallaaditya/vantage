import { useTranslation } from 'react-i18next';
import { useDashboardQuery } from '@/shared/filters/useDashboardQuery';
import { OverviewBody } from './OverviewBody';

export function OverviewPage() {
    const { t } = useTranslation();
    const query = useDashboardQuery();
    return (
        <div className="flex flex-col gap-4">
            <h1 className="text-xl font-semibold">{t('overview.title')}</h1>
            <OverviewBody query={query} />
        </div>
    );
}
