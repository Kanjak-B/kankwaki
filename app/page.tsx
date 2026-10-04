import Link from 'next/link';
import { headers } from 'next/headers';
import { eq } from 'drizzle-orm';
import { CalendarCheck, CalendarDays, Flag, Flame, Hand, Medal, PartyPopper, RefreshCw, Sparkles, Sun, Trophy, UserRound } from 'lucide-react';
import { database } from '@/db';
import * as s from '@/db/schema';
import { addDays, addMonths, dayMonth, displayDate, isCivilDate, monthStart, startOfWeek, today, weekRange, weekdayShort } from '@/lib/dates';
import { currentMemberId } from '@/lib/auth';
import { addMyAbsence, deleteMyAbsence, memberLogin, memberLogout, regenerateCalendarLink } from './member/actions';
import { entriesSince, scores, streak } from '@/services/stats';
import { WeekCalendar } from '@/components/week-calendar';
import { MonthCalendar } from '@/components/month-calendar';
import { TaskCard, type Person } from '@/components/task-card';
import { Avatar, PALETTE, Ring } from '@/components/ui-bits';
import { ActionButton } from '@/components/action-buttons';
import { Logo } from '@/components/logo';
export const dynamic = 'force-dynamic';
type View = 'today' | 'week' | 'ranking' | 'me';
const VIEWS: {
    key: View;
    label: string;
    icon: typeof CalendarCheck;
}[] = [{ key: 'today', label: 'Aujourd’hui', icon: CalendarCheck }, { key: 'week', label: 'Semaine', icon: CalendarDays }, { key: 'ranking', label: 'Classement', icon: Trophy }, { key: 'me', label: 'Moi', icon: UserRound }];
export default async function Home({ searchParams }: {
    searchParams: Promise<{
        view?: string;
        day?: string;
        week?: string;
        f?: string;
        m?: string;
        error?: string;
        info?: string;
    }>;
}) {
    const query = await searchParams;
    const db = database();
    const house = await db.select().from(s.houses).get();
    const current = today(house?.timezone || 'Africa/Johannesburg');
    const view: View = (VIEWS.find(v => v.key === query.view)?.key) ?? 'today';
    const day = isCivilDate(query.day) ? query.day : current;
    const week = startOfWeek(isCivilDate(query.week) ? query.week : view === 'today' ? day : current);
    const weekDates = Array.from({ length: 7 }, (_, i) => addDays(week, i));
    const everyone = (await db.select().from(s.members)).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    const people: Record<string, Person> = Object.fromEntries(everyone.map((p, i) => [p.id, { id: p.id, name: p.name, icon: p.icon, color: i % PALETTE }]));
    const meId = await currentMemberId();
    const self = everyone.find(p => p.id === meId && p.active);
    const month = isCivilDate(query.m) ? monthStart(query.m) : monthStart(view === 'week' ? addDays(week, 3) : day);
    const entries = await entriesSince([addDays(current, -60), addDays(month, -7)].sort()[0]);
    const dayRows = await db.select().from(s.days);
    const planned = new Set(dayRows.map(d => d.date));
    const active = everyone.filter(p => p.active);
    const poolAll = entries.filter(e => e.offered && !e.done && e.date >= current).sort((a, b) => a.date.localeCompare(b.date));
    const href = (v: View, extra = '') => `/?view=${v}${extra}`;
    const filter = self && (query.f === 'mine' || query.f === 'todo') ? query.f : 'all';
    const dayAll = entries.filter(e => e.date === day);
    const dayEntries = dayAll.filter(e => filter === 'all' || (filter === 'mine' ? e.memberId === self?.id : !e.done)).sort((a, b) => Number(b.memberId === self?.id) - Number(a.memberId === self?.id) || Number(a.done) - Number(b.done) || a.taskName.localeCompare(b.taskName));
    const dayDone = dayAll.filter(e => e.done).length;
    const weekEntries = entries.filter(e => e.date >= weekDates[0] && e.date <= weekDates[6]);
    const board = scores(entries, active.map(p => p.id), weekDates[0], weekDates[6], current);
    const mineScore = board.find(b => b.memberId === self?.id);
    const joinable = active.filter(p => p.pinHash);
    const calendar = <MonthCalendar month={month} current={current} selected={view === 'today' ? day : undefined} range={view === 'week' ? [weekDates[0], weekDates[6]] : undefined} entries={entries} people={people} mineId={self?.id}
        prevHref={href(view, `&${view === 'week' ? 'week=' + week : 'day=' + day}&m=${addMonths(month, -1)}`)} nextHref={href(view, `&${view === 'week' ? 'week=' + week : 'day=' + day}&m=${addMonths(month, 1)}`)}
        hrefFor={d => href(view, `&${view === 'week' ? 'week' : 'day'}=${d}&m=${month}`)}/>;
    const complete = dayAll.length > 0 && dayDone === dayAll.length;
    const message = !planned.has(day) ? 'Rien n’est encore planifié pour ce jour.' : !dayAll.length ? 'Journée libre pour tout le monde.' : complete ? 'Tout est fait, bravo à la maison !' : `Plus que ${dayAll.length - dayDone} à faire.`;
    let calendarUrl = '';
    if (view === 'me' && self) {
        let token = self.calendarToken;
        if (!token) {
            token = Array.from(crypto.getRandomValues(new Uint8Array(18)), b => b.toString(16).padStart(2, '0')).join('');
            await db.update(s.members).set({ calendarToken: token }).where(eq(s.members.id, self.id));
        }
        const h = await headers();
        calendarUrl = `${h.get('x-forwarded-proto') || 'http'}://${h.get('x-forwarded-host') || h.get('host')}/api/calendar/${token}.ics`;
    }
    const myAbsences = self ? (await db.select().from(s.absences).where(eq(s.absences.memberId, self.id))).filter(a => a.endDate >= current).sort((a, b) => a.startDate.localeCompare(b.startDate)) : [];
    const totalPlanned = weekEntries.reduce((n, e) => n + e.weight, 0) || 1;
    return <div className="app">
        <header className="topbar">
            <Link className="brand" href="/"><Logo size={32}/><span>Kankwaki</span><em>{house?.name && house.name !== 'Kankwaki' ? house.name : ''}</em></Link>
            <nav className="nav-desktop" aria-label="Navigation principale">{VIEWS.map(v => <Link key={v.key} href={href(v.key)} aria-current={view === v.key ? 'page' : undefined}><v.icon size={16}/>{v.label}</Link>)}</nav>
            <div className="topbar-actions">{self ? <form action={memberLogout}><button className="ghost" title="Se déconnecter"><Avatar name={self.name} icon={self.icon} color={people[self.id].color} size="sm"/>{self.name}</button></form> : <Link className="ghost" href={href('me')}>Connexion</Link>}<Link className="ghost subtle" href="/admin">Admin</Link></div>
        </header>
        {query.error && <p role="alert" className="notice">{query.error === 'locked' ? 'Trop d’essais. Réessayez dans 10 minutes.' : query.error === '1' ? 'Code incorrect.' : query.error}</p>}
        {query.info && <p role="status" className="success">{query.info}</p>}

        {view === 'today' && <div className="split"><aside className="side card">{calendar}</aside><div className="main">
            <section className="day-head-row">
                <div><p className="eyebrow">{day === current ? 'Aujourd’hui' : day < current ? 'Journée passée' : 'À venir'}</p><h1>{displayDate(day)}</h1><p className="lead">{complete && <PartyPopper size={18} className="inline-icon"/>}{message}</p>
                    <div className="day-nav"><Link className="ghost" href={href('today', `&day=${addDays(day, -1)}`)} aria-label="Jour précédent">‹</Link>{day !== current && <Link className="ghost" href={href('today')}>Aujourd’hui</Link>}<Link className="ghost" href={href('today', `&day=${addDays(day, 1)}`)} aria-label="Jour suivant">›</Link></div></div>
                <Ring value={dayDone} max={dayAll.length} size={112} label="tâches faites"/>
            </section>
            {self ? <p className="statline"><span><b>{mineScore?.points ?? 0}</b> pts</span><span><b>{mineScore?.streak ?? 0}</b> <Flame size={15} className="inline-icon flame"/> série</span><span><b>{mineScore?.done ?? 0}/{mineScore?.total ?? 0}</b> cette semaine</span><Link href={href('me')}>Mon espace ›</Link></p> : <p className="statline"><span>Coche tes tâches et gagne des points.</span><Link href={href('me')}>Me connecter ›</Link></p>}
            {self && dayAll.length > 0 && <div className="filters" role="group" aria-label="Filtrer les tâches">{([['all', 'Toutes'], ['mine', 'Les miennes'], ['todo', 'À faire']] as const).map(([key, label]) => <Link key={key} href={href('today', `&day=${day}${key === 'all' ? '' : '&f=' + key}`)} aria-current={filter === key ? 'true' : undefined}>{label}</Link>)}</div>}
            {dayEntries.length > 0 ? <section className="tasks">{dayEntries.map(e => <TaskCard key={e.id} entry={e} owner={people[e.memberId]} mineId={self?.id} current={current}/>)}</section> : <div className="empty"><Sun size={34} strokeWidth={1.5}/><h2>{dayAll.length ? 'Rien à afficher avec ce filtre.' : planned.has(day) ? 'Rien à faire ce jour-là.' : 'Pas encore de planning.'}</h2><p>{planned.has(day) ? 'Profitez-en.' : 'L’administrateur prépare la répartition.'}</p></div>}
            {poolAll.length > 0 && <section className="pool"><div className="section-head"><h2><Hand size={18} className="inline-icon"/>À reprendre <span className="count">{poolAll.length}</span></h2><p className="muted">Quelqu’un ne peut pas, un coup de main ?</p></div><div className="tasks">{poolAll.map(e => <div key={e.id} className="pool-item"><p className="pool-date">{weekdayShort(e.date)} {dayMonth(e.date)}</p><TaskCard entry={e} owner={people[e.memberId]} mineId={self?.id} current={current}/></div>)}</div></section>}
        </div></div>}

        {view === 'week' && <div className="split"><aside className="side card">{calendar}</aside><div className="main">
            <div className="page-head"><div><p className="eyebrow">Semaine</p><h1>{weekRange(week)}</h1></div>
                <div className="day-nav"><Link className="ghost" href={href('week', `&week=${addDays(week, -7)}`)} aria-label="Semaine précédente">‹</Link>{week !== startOfWeek(current) && <Link className="ghost" href={href('week')}>Cette semaine</Link>}<Link className="ghost" href={href('week', `&week=${addDays(week, 7)}`)} aria-label="Semaine suivante">›</Link></div></div>
            <ul className="legend">{active.map(p => { const mine = weekEntries.filter(e => e.memberId === p.id); return <li key={p.id} className={'chip m' + people[p.id].color}><Avatar name={p.name} icon={p.icon} color={people[p.id].color} size="sm"/>{p.name}<b>{mine.length}</b></li>; })}</ul>
            <WeekCalendar days={weekDates} planned={planned} entries={weekEntries} people={people} current={current} mineId={self?.id}/>
        </div></div>}

        {view === 'ranking' && <>
            <div className="page-head"><div><p className="eyebrow">CLASSEMENT · {weekRange(week).toUpperCase()}</p><h1>Qui assure le plus ?</h1></div>
                <div className="day-nav"><Link className="ghost" href={href('ranking', `&week=${addDays(week, -7)}`)} aria-label="Semaine précédente">←</Link>{week !== startOfWeek(current) && <Link className="ghost" href={href('ranking')}>Cette semaine</Link>}<Link className="ghost" href={href('ranking', `&week=${addDays(week, 7)}`)} aria-label="Semaine suivante">→</Link></div></div>
            {board.some(b => b.points > 0) ? <section className="podium">{[1, 0, 2].map(rank => { const b = board[rank]; const p = b && people[b.memberId]; return b && p ? <div key={rank} className={'step step-' + (rank + 1) + ' m' + p.color}><Avatar name={p.name} icon={p.icon} color={p.color} size="lg"/><strong>{p.name}</strong><span>{b.points} pt{b.points > 1 ? 's' : ''}</span><div className="block"><Medal size={28} className={'medal medal-' + (rank + 1)}/></div></div> : <div key={rank} className="step"/>; })}</section> : <div className="card empty"><Flag size={34} strokeWidth={1.5}/><h2>La course n’a pas encore commencé.</h2><p>Les points arrivent dès que des tâches sont cochées.</p></div>}
            <section className="card rows">{board.map((b, i) => { const p = people[b.memberId]; const planned = weekEntries.filter(e => e.memberId === b.memberId).reduce((n, e) => n + e.weight, 0); return <div key={b.memberId} className={'row m' + p.color}><span className="rank">{i + 1}</span><Avatar name={p.name} icon={p.icon} color={p.color}/><div className="row-main"><strong>{p.name}{b.streak >= 3 && <em title="Série en cours"><Flame size={14} className="inline-icon flame"/>{b.streak}</em>}</strong><div className="bar" title={`Charge planifiée : ${planned} pt`}><i style={{ width: Math.round(planned / totalPlanned * 100) + '%' }}/></div><small>{b.done}/{b.total} faites · {planned} pt planifiés ({Math.round(planned / totalPlanned * 100)} % de la charge)</small></div><span className="score">{b.points}<small>pts</small></span></div>; })}</section>
            <p className="muted center">Points = poids des tâches faites. La barre montre la part de charge planifiée : plus elle est équilibrée, plus la répartition est juste.</p>
        </>}

        {view === 'me' && !self && <section className="card login"><h1>Mon espace</h1><p className="muted">Ton planning perso, tes points, ton agenda.</p>
            {joinable.length ? <form action={memberLogin} className="stack"><label>Qui es-tu ?<select name="memberId" required defaultValue=""><option value="" disabled>Choisir mon prénom</option>{joinable.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Mon code<input name="pin" type="password" inputMode="numeric" autoComplete="current-password" pattern="\d{4,6}" required/></label><button>Entrer</button></form> : <p>Aucun membre n’a encore de code. L’administrateur peut en définir un dans « Membres ».</p>}</section>}

        {view === 'me' && self && <>
            <div className="page-head"><div><p className="eyebrow">MON ESPACE</p><h1 className="greeting"><Avatar name={self.name} icon={self.icon} color={people[self.id].color} size="lg"/>Salut {self.name}</h1></div></div>
            <section className="tiles"><div className="card tile"><span>Points · semaine</span><strong>{mineScore?.points ?? 0}</strong></div><div className="card tile"><span>Série en cours</span><strong>{streak(entries, self.id, current)} <Flame size={22} className="inline-icon flame"/></strong></div><div className="card tile"><span>Faites · semaine</span><strong>{mineScore?.done ?? 0}<small>/{mineScore?.total ?? 0}</small></strong></div></section>
            <h2 className="section-title">Aujourd’hui</h2>
            {entries.some(e => e.date === current && e.memberId === self.id) ? <section className="tasks">{entries.filter(e => e.date === current && e.memberId === self.id).map(e => <TaskCard key={e.id} entry={e} owner={people[e.memberId]} mineId={self.id} current={current}/>)}</section> : <div className="card empty small"><Sparkles size={26} strokeWidth={1.5}/><p>{planned.has(current) ? 'Rien pour toi aujourd’hui.' : 'Le planning du jour n’est pas encore généré.'}</p></div>}
            <div className="page-head tight"><h2 className="section-title">Ma semaine · {weekRange(week)}</h2><div className="day-nav"><Link className="ghost" href={href('me', `&week=${addDays(week, -7)}`)} aria-label="Semaine précédente">←</Link><Link className="ghost" href={href('me', `&week=${addDays(week, 7)}`)} aria-label="Semaine suivante">→</Link></div></div>
            <WeekCalendar days={weekDates} planned={planned} entries={weekEntries} people={people} current={current} mineId={self.id} onlyMine/>
            <section className="two">
                <div className="card stack"><h2>Je suis absent(e)</h2><p className="muted">Tes tâches sur la période sont redistribuées équitablement aux autres, et plus rien ne te sera attribué.</p>
                    <form action={addMyAbsence} className="inline-form"><label>Du<input type="date" name="from" min={current} defaultValue={current} required/></label><label>Au<input type="date" name="to" min={current} defaultValue={current} required/></label><button>Déclarer</button></form>
                    {myAbsences.map(a => <div className="absence" key={a.id}><span>{dayMonth(a.startDate)}{a.endDate !== a.startDate && ` → ${dayMonth(a.endDate)}`}</span><ActionButton className="pill" run={deleteMyAbsence.bind(null, a.id)} confirmMessage="Annuler cette absence ?">Annuler</ActionButton></div>)}</div>
                <div className="card stack"><h2>Mon calendrier</h2><p className="muted">Abonne-toi : tes tâches apparaissent dans Google Agenda, Apple Calendar ou Outlook, et se mettent à jour toutes seules.</p>
                    <label>Lien d’abonnement<input readOnly value={calendarUrl} aria-label="Lien d’abonnement au calendrier"/></label><a className="pill pill-solid" href={calendarUrl.replace(/^https?:/, 'webcal:')}>S’abonner</a><div className="row-actions"><p className="muted tiny">Ce lien est privé : ne le partage pas.</p><ActionButton className="pill" run={regenerateCalendarLink} confirmMessage="Générer un nouveau lien ? L’ancien cessera de fonctionner."><RefreshCw size={14}/> Nouveau lien</ActionButton></div></div>
            </section>
            {poolAll.filter(e => e.memberId !== self.id).length > 0 && <section className="card pool"><div className="section-head"><h2>À reprendre</h2></div><div className="tasks">{poolAll.filter(e => e.memberId !== self.id).map(e => <div key={e.id} className="pool-item"><p className="pool-date">{weekdayShort(e.date)} {dayMonth(e.date)}</p><TaskCard entry={e} owner={people[e.memberId]} mineId={self.id} current={current}/></div>)}</div></section>}
        </>}

        <footer className="foot"><span>La maison s’organise, ensemble.</span><span className="author-credit"><span>By Kanjak</span> | <a href="https://github.com/Kanjak-B" target="_blank" rel="noopener noreferrer" aria-label="Profil GitHub de Kanjak-B">GitHub ↗</a></span></footer>
        <nav className="tabbar" aria-label="Navigation">{VIEWS.map(v => <Link key={v.key} href={href(v.key)} aria-current={view === v.key ? 'page' : undefined}><v.icon size={22}/><span>{v.label}</span></Link>)}</nav>
    </div>;
}
