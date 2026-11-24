import { BarChart3, Database, Lightbulb } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/design-system/components/Button';
import { Card } from '@/design-system/components/Card';
import { ErrorState } from '@/design-system/components/ErrorState';
import { useLoadSample } from '@/shared/api/hooks';
import { BRAND } from '@/config/brand';

const STEPS = [
    { key: 'data', icon: Database },
    { key: 'analytics', icon: BarChart3 },
    { key: 'intelligence', icon: Lightbulb },
] as const;

/**
 * Shown while the workspace is empty. It mirrors the product's three layers: bring the data in,
 * measure it, then act on it. One button loads the dataset; the app then opens on the Overview.
 */
export function OnboardingPage() {
    const { t } = useTranslation();
    const load = useLoadSample();

    return (
        <div className="mx-auto flex max-w-3xl flex-col gap-6 py-8">
            <div>
                <h1 className="text-xl font-semibold">
                    {t('onboarding.title', { brand: BRAND.name })}
                </h1>
                <p className="text-muted">{t('onboarding.subtitle')}</p>
            </div>

            <ol className="grid gap-3 md:grid-cols-3">
                {STEPS.map(({ key, icon: Icon }, i) => (
                    <li key={key}>
                        <Card className="h-full">
                            <div className="mb-3 flex items-center gap-2">
                                <span className="grid h-8 w-8 place-items-center rounded-md bg-accent-soft text-accent">
                                    <Icon size={18} aria-hidden />
                                </span>
                                <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                                    {i + 1}
                                </span>
                            </div>
                            <h2 className="text-md font-semibold">
                                {t(`onboarding.${key}.title`)}
                            </h2>
                            <p className="mt-1 text-sm text-muted">{t(`onboarding.${key}.body`)}</p>
                        </Card>
                    </li>
                ))}
            </ol>

            {load.isError ? (
                <ErrorState error={load.error} onRetry={() => load.mutate()} />
            ) : (
                <div className="flex flex-col items-start gap-2">
                    <Button
                        variant="primary"
                        loading={load.isPending}
                        onClick={() => load.mutate()}
                    >
                        {load.isPending ? t('onboarding.loading') : t('onboarding.cta')}
                    </Button>
                    <p className="text-xs text-muted">{t('onboarding.hint')}</p>
                </div>
            )}
        </div>
    );
}
