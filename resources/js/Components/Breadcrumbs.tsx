import React from 'react';
import { Link } from '@inertiajs/react';
import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
    label: string;
    href?: string;
}

export default function Breadcrumbs({ items, className = '' }: { items: BreadcrumbItem[]; className?: string }) {
    return (
        <nav aria-label="Breadcrumb" className={`flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-500 ${className}`}>
            {items.map((item, idx) => {
                const isLast = idx === items.length - 1;
                return (
                    <React.Fragment key={`${item.label}-${idx}`}>
                        {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />}
                        {isLast || !item.href ? (
                            <span className={isLast ? 'text-slate-900 font-bold truncate max-w-[260px]' : 'truncate'} aria-current={isLast ? 'page' : undefined}>
                                {item.label}
                            </span>
                        ) : (
                            <Link
                                href={item.href}
                                className="inline-flex items-center gap-1 hover:text-brand-700 transition-colors shrink-0"
                            >
                                {idx === 0 && <Home className="w-3.5 h-3.5" />}
                                <span>{item.label}</span>
                            </Link>
                        )}
                    </React.Fragment>
                );
            })}
        </nav>
    );
}
