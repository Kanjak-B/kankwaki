import Link from 'next/link';
import { Plus, X } from 'lucide-react';
export function PageHeader({ subtitle, action }: {
    subtitle: string;
    action?: {
        href: string;
        label: string;
    };
}) {
    return <div className="page-intro"><p>{subtitle}</p>{action && <Link className="pill pill-solid" href={action.href}><Plus size={15}/>{action.label}</Link>}</div>;
}
export function Filters({ base, current, options }: {
    base: string;
    current: string;
    options: [string, string, number][];
}) {
    return <div className="filters" role="group" aria-label="Filtrer">{options.map(([key, label, count]) => <Link key={key} href={key === 'all' ? base : `${base}?f=${key}`} aria-current={current === key ? 'true' : undefined}>{label}<b>{count}</b></Link>)}</div>;
}
export function Detail({ title, subtitle, closeHref, children }: {
    title: string;
    subtitle?: string;
    closeHref: string;
    children: React.ReactNode;
}) {
    return <aside className="detail card"><div className="detail-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><Link className="icon-btn" href={closeHref} aria-label="Fermer"><X size={18}/></Link></div>{children}</aside>;
}
export function EmptyHint({ icon, title, text }: {
    icon: React.ReactNode;
    title: string;
    text: string;
}) {
    return <div className="empty-hint">{icon}<h3>{title}</h3><p>{text}</p></div>;
}
