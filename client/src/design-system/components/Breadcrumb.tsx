import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export interface Crumb {
    label: string;
    to?: string;
}

/** Group > Branch > Rep trail. The last item is the current page. */
export function Breadcrumb({ items }: { items: Crumb[] }) {
    const { t } = useTranslation();
    return (
        <nav aria-label={t('breadcrumb.label')} className="text-sm text-muted">
            <ol className="flex flex-wrap items-center gap-1">
                {items.map((c, i) => {
                    const last = i === items.length - 1;
                    return (
                        <li key={`${c.label}-${i}`} className="flex items-center gap-1">
                            {c.to && !last ? (
                                <Link to={c.to} className="text-accent hover:underline">
                                    {c.label}
                                </Link>
                            ) : (
                                <span aria-current={last ? 'page' : undefined} className="text-fg">
                                    {c.label}
                                </span>
                            )}
                            {!last && <ChevronRight size={14} aria-hidden />}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}
