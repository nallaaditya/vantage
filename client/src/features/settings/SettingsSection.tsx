import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/design-system/components/Badge';
import { Card, CardHeader } from '@/design-system/components/Card';

type Scope = 'device' | 'account';

export function Section({
    title,
    hint,
    scope,
    children,
}: {
    title: string;
    hint: string;
    scope: Scope;
    children: ReactNode;
}) {
    const { t } = useTranslation();
    return (
        <Card>
            <CardHeader
                title={title}
                subtitle={hint}
                action={
                    <Badge tone={scope === 'device' ? 'neutral' : 'accent'}>
                        {t(`settings.scope.${scope}`)}
                    </Badge>
                }
            />
            <div className="flex flex-col gap-4">{children}</div>
        </Card>
    );
}

export const inputClass = 'h-9 w-32 rounded-md border border-line bg-surface px-2 text-sm text-fg';
