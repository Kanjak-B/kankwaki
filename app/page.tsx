import Link from 'next/link';
import { and, asc, gte, inArray, lte } from 'drizzle-orm';
import { database } from '@/db';
import * as s from '@/db/schema';
import { addDays, isCivilDate, startOfWeek, today, weekRange } from '@/lib/dates';
import { currentMemberId } from '@/lib/auth';
import { memberLogin, memberLogout } from './member/actions';
import { WeekCalendar, type Cell } from '@/components/week-calendar';
export const dynamic = 'force-dynamic';
export default async function Home({ searchParams }: {
    searchParams: Promise<{
        week?: string;
        view?: string;
        error?: string;
    }>;
}) {
    const query = await searchParams;
    const db = database();
    const house = await db.select().from(s.houses).get();
    const current = today(house?.timezone || 'Africa/Johannesburg');
    const week = startOfWeek(isCivilDate(query.week) ? query.week : current);
    const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
    const everyone = (await db.select().from(s.members)).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    const colors = Object.fromEntries(everyone.map((p, i) => [p.id, i % 6]));
    const names = Object.fromEntries(everyone.map(p => [p.id, p.name]));
    const meId = await currentMemberId();
    const me = everyone.find(p => p.id === meId && p.active);
    const view = query.view === 'me' ? 'me' : 'house';
    const dayRows = await db.select().from(s.days).where(and(gte(s.days.date, days[0]), lte(s.days.date, days[6]))).orderBy(asc(s.days.date));
    const rows = dayRows.length ? await db.select().from(s.assignments).where(inArray(s.assignments.dayId, dayRows.map(d => d.id))) : [];
    const dateOf = Object.fromEntries(dayRows.map(d => [d.id, d.date]));
    const byDate: Record<string, Cell[]> = {};
    for (const a of rows.sort((x, y) => x.taskName.localeCompare(y.taskName) || x.label.localeCompare(y.label)))
        (byDate[dateOf[a.dayId]] ||= []).push({ id: a.id, taskName: a.taskName, label: a.label, memberId: a.memberId });
    const planned = new Set(dayRows.map(d => d.date));
    const load = (id: string) => Object.values(byDate).flat().filter(c => c.memberId === id).length;
    const todayMine = (byDate[current] || []).filter(c => c.memberId === me?.id);
    const link = (v: string, w: string) => `/?view=${v}&week=${w}`;
    const joinable = everyone.filter(p => p.active && p.pinHash);
    return <main className="shell">
        <header className="topbar"><Link className="brand" href="/">⌂ Kankwaki</Link><div className="topbar-actions">{me && <form action={memberLogout}><button className="ghost" title="Se déconnecter">{me.name} · Quitter</button></form>}<Link className="admin-link" href="/admin">Administration ↗</Link></div></header>
        <section className="intro"><p className="eyebrow">{house?.name?.toUpperCase() || 'NOTRE MAISON'}</p><h1>{view === 'me' && me ? `Salut ${me.name} 👋` : 'Qui fait quoi cette semaine ?'}</h1></section>
        <div className="tabs" role="tablist"><Link role="tab" aria-selected={view === 'house'} href={link('house', week)}>Toute la maison</Link><Link role="tab" aria-selected={view === 'me'} href={link('me', week)}>Mes tâches</Link></div>
        <div className="weeknav"><Link className="secondary" href={link(view, addDays(week, -7))} aria-label="Semaine précédente">←</Link><div className="weeknav-title"><strong>{weekRange(week)}</strong></div><Link className="secondary" href={link(view, addDays(week, 7))} aria-label="Semaine suivante">→</Link>{week !== startOfWeek(current) && <Link className="ghost" href={link(view, current)}>Cette semaine</Link>}</div>
        {view === 'me' && !me ? <div className="panel stack login-card"><h2>Mon espace personnel</h2>
            {query.error && <p role="alert" className="notice">{query.error === 'locked' ? 'Trop d’essais. Réessayez dans 10 minutes.' : 'Code incorrect.'}</p>}
            {joinable.length ? <form action={memberLogin} className="stack"><label>Qui es-tu ?<select name="memberId" required defaultValue=""><option value="" disabled>Choisir mon prénom</option>{joinable.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Mon code<input name="pin" type="password" inputMode="numeric" autoComplete="current-password" pattern="\d{4,6}" required/></label><button>Voir mes tâches</button></form> : <p>Aucun membre n’a encore de code. L’administrateur peut en définir un dans « Membres ».</p>}
        </div> : <>
            {view === 'me' && me && <div className="panel today-card"><p className="eyebrow">AUJOURD’HUI</p>{todayMine.length ? <ul className="today-list">{todayMine.map(c => <li key={c.id}><span className="task-dot"/><div>{c.taskName}<small>{c.label}</small></div></li>)}</ul> : <p className="rest">{planned.has(current) ? 'Rien pour toi aujourd’hui. Profites-en !' : 'Le planning du jour n’est pas encore généré.'}</p>}<p className="week-count">{load(me.id)} tâche{load(me.id) > 1 ? 's' : ''} cette semaine</p></div>}
            {view === 'house' && <ul className="legend">{everyone.filter(p => p.active || load(p.id)).map(p => <li key={p.id} className={'chip m' + colors[p.id]}>{p.name}<b>{load(p.id)}</b></li>)}</ul>}
            <WeekCalendar days={days} planned={planned} byDate={byDate} names={names} colors={colors} current={current} mineId={me?.id} onlyMine={view === 'me'}/>
        </>}
        <footer>La maison s’organise, ensemble.<span>Kankwaki · {house?.name || 'Notre maison'}</span></footer>
        <div className="author-credit" aria-label="Auteur"><span>By Kanjak</span> | <a href="https://github.com/Kanjak-B" target="_blank" rel="noopener noreferrer" aria-label="Profil GitHub de Kanjak-B">GitHub ↗</a></div>
    </main>;
}
