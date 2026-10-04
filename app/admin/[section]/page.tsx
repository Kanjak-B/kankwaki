import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowUpRight, CalendarDays, History, LayoutDashboard, ListChecks, LogOut, Settings as SettingsIcon, Users } from 'lucide-react';
import { requireAdmin } from '@/lib/auth';
import { logout } from '../actions';
import { loadAdminData, type Query } from '../_lib/data';
import { Overview } from '../_sections/overview';
import { Members } from '../_sections/members';
import { Tasks } from '../_sections/tasks';
import { Planning } from '../_sections/planning';
import { Settings } from '../_sections/settings';
import { Journal } from '../_sections/journal';
import { Logo } from '@/components/logo';
const SECTIONS = [
    { key: 'overview', label: 'Aperçu', title: 'Vue d’ensemble', icon: LayoutDashboard },
    { key: 'members', label: 'Membres', title: 'Les membres de la maison', icon: Users },
    { key: 'tasks', label: 'Tâches', title: 'Les tâches du quotidien', icon: ListChecks },
    { key: 'planning', label: 'Planning', title: 'Le calendrier de la maison', icon: CalendarDays },
    { key: 'settings', label: 'Configuration', title: 'Les règles du planning', icon: SettingsIcon },
    { key: 'journal', label: 'Journal', title: 'Journal d’activité', icon: History },
] as const;
export default async function Section({ params, searchParams }: {
    params: Promise<{
        section: string;
    }>;
    searchParams: Promise<Query>;
}) {
    await requireAdmin();
    const { section } = await params;
    const meta = SECTIONS.find(x => x.key === section);
    if (!meta)
        notFound();
    const query = await searchParams;
    const data = await loadAdminData(query);
    return <main className="shell">
        <header className="admin-top"><Link className="brand" href="/admin"><Logo size={32}/><span>Kankwaki</span><em>Administration</em></Link>
            <div className="topbar-actions"><Link className="ghost" href="/">Voir le site <ArrowUpRight size={14}/></Link><form action={logout}><button className="ghost"><LogOut size={15}/>Déconnexion</button></form></div></header>
        <nav aria-label="Sections">{SECTIONS.map(x => <Link key={x.key} aria-current={section === x.key ? 'page' : undefined} href={'/admin/' + x.key}><x.icon size={16}/>{x.label}</Link>)}</nav>
        <h1>{meta.title}</h1>
        {query.error && <p role="alert" className="notice">{query.error}</p>}
        {query.saved && <p role="status" className="success">{query.info || 'Modifications enregistrées.'}</p>}
        {section === 'overview' && <Overview data={data}/>}
        {section === 'members' && <Members data={data} query={query}/>}
        {section === 'tasks' && <Tasks data={data} query={query}/>}
        {section === 'planning' && <Planning data={data} query={query}/>}
        {section === 'settings' && <Settings data={data}/>}
        {section === 'journal' && <Journal data={data}/>}
    </main>;
}
