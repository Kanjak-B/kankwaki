'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarCheck, CalendarDays, Trophy, UserRound, type LucideIcon } from 'lucide-react';
const ITEMS: {
    href: string;
    label: string;
    icon: LucideIcon;
    match: (path: string) => boolean;
}[] = [
    { href: '/', label: 'Aujourd’hui', icon: CalendarCheck, match: p => p === '/' },
    { href: '/semaine', label: 'Semaine', icon: CalendarDays, match: p => p.startsWith('/semaine') },
    { href: '/classement', label: 'Classement', icon: Trophy, match: p => p.startsWith('/classement') },
    { href: '/moi', label: 'Moi', icon: UserRound, match: p => p.startsWith('/moi') || p.startsWith('/connexion') },
];
// Navigation principale : en haut sur ordinateur, en barre d'onglets sur mobile.
export function MainNav({ variant }: {
    variant: 'top' | 'tabs';
}) {
    const path = usePathname();
    return <nav className={variant === 'top' ? 'nav-desktop' : 'tabbar'} aria-label="Navigation principale">{ITEMS.map(i => <Link key={i.href} href={i.href} aria-current={i.match(path) ? 'page' : undefined}><i.icon size={variant === 'top' ? 16 : 22}/>{variant === 'top' ? i.label : <span>{i.label}</span>}</Link>)}</nav>;
}
// Sous-navigation de l'espace membre (onglets).
const TABS = [{ href: '/moi', label: 'Aujourd’hui' }, { href: '/moi/semaine', label: 'Ma semaine' }, { href: '/moi/stats', label: 'Mes stats' }, { href: '/moi/reglages', label: 'Réglages' }];
export function MemberTabs() {
    const path = usePathname();
    return <nav className="subtabs" aria-label="Mon espace">{TABS.map(t => <Link key={t.href} href={t.href} aria-current={path === t.href ? 'page' : undefined}>{t.label}</Link>)}</nav>;
}
