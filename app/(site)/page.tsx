import Link from 'next/link';
import { Flame, Hand, PartyPopper, Sun } from 'lucide-react';
import { addDays, addMonths, dayMonth, displayDate, isCivilDate, monthStart, weekdayShort } from '@/lib/dates';
import { link } from '@/lib/links';
import { loadSite } from '@/lib/site';
import { scores } from '@/services/stats';
import { MonthCalendar } from '@/components/month-calendar';
import { TaskCard } from '@/components/task-card';
import { Ring } from '@/components/ui-bits';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Aujourd’hui' };
export default async function TodayPage({ searchParams }: {
    searchParams: Promise<{
        day?: string;
        f?: string;
        m?: string;
        error?: string;
        info?: string;
    }>;
}) {
    const query = await searchParams;
    const { current, active, people, self, entries, planned, pool, mySkills } = await loadSite();
    const day = isCivilDate(query.day) ? query.day : current;
    const month = isCivilDate(query.m) ? monthStart(query.m) : monthStart(day);
    const filter = self && (query.f === 'mine' || query.f === 'todo') ? query.f : 'all';
    const dayAll = entries.filter(e => e.date === day);
    const dayEntries = dayAll.filter(e => filter === 'all' || (filter === 'mine' ? e.memberId === self?.id : !e.done)).sort((a, b) => Number(b.memberId === self?.id) - Number(a.memberId === self?.id) || Number(a.done) - Number(b.done) || a.taskName.localeCompare(b.taskName));
    const dayDone = dayAll.filter(e => e.done).length;
    const complete = dayAll.length > 0 && dayDone === dayAll.length;
    const message = !planned.has(day) ? 'Rien n’est encore planifié pour ce jour.' : !dayAll.length ? 'Journée libre pour tout le monde.' : complete ? 'Tout est fait, bravo à la maison !' : `Plus que ${dayAll.length - dayDone} à faire.`;
    const monday = addDays(day, -((new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7));
    const mine = scores(entries, active.map(p => p.id), monday, addDays(monday, 6), current).find(b => b.memberId === self?.id);
    const here = (extra: Record<string, string | undefined>) => link('/', extra);
    const calendar = <MonthCalendar month={month} current={current} selected={day} entries={entries} people={people} mineId={self?.id}
        prevHref={here({ day, m: addMonths(month, -1) })} nextHref={here({ day, m: addMonths(month, 1) })} hrefFor={d => here({ day: d, m: month })}/>;
    return <>
        {query.error && <p role="alert" className="notice">{query.error}</p>}
        {query.info && <p role="status" className="success">{query.info}</p>}
        <div className="split"><aside className="side card">{calendar}</aside><div className="main">
            <section className="day-head-row">
                <div><p className="eyebrow">{day === current ? 'Aujourd’hui' : day < current ? 'Journée passée' : 'À venir'}</p><h1>{displayDate(day)}</h1><p className="lead">{complete && <PartyPopper size={18} className="inline-icon"/>}{message}</p>
                    <div className="day-nav"><Link className="ghost" href={here({ day: addDays(day, -1) })} aria-label="Jour précédent">‹</Link>{day !== current && <Link className="ghost" href="/">Aujourd’hui</Link>}<Link className="ghost" href={here({ day: addDays(day, 1) })} aria-label="Jour suivant">›</Link></div></div>
                <Ring value={dayDone} max={dayAll.length} size={112} label="tâches faites"/>
            </section>
            {self ? <p className="statline"><span><b>{mine?.points ?? 0}</b> pts</span><span><b>{mine?.streak ?? 0}</b> <Flame size={15} className="inline-icon flame"/> série</span><span><b>{mine?.done ?? 0}/{mine?.total ?? 0}</b> cette semaine</span><Link href="/moi">Mon espace ›</Link></p> : <p className="statline"><span>Coche tes tâches et gagne des points.</span><Link href="/connexion">Me connecter ›</Link></p>}
            {self && dayAll.length > 0 && <div className="filters" role="group" aria-label="Filtrer les tâches">{([['all', 'Toutes'], ['mine', 'Les miennes'], ['todo', 'À faire']] as const).map(([key, label]) => <Link key={key} href={here({ day: day === current ? undefined : day, f: key === 'all' ? undefined : key })} aria-current={filter === key ? 'true' : undefined}>{label}</Link>)}</div>}
            {dayEntries.length > 0 ? <section className="tasks">{dayEntries.map(e => <TaskCard key={e.id} entry={e} owner={people[e.memberId]} mineId={self?.id} current={current}/>)}</section> : <div className="empty"><Sun size={34} strokeWidth={1.5}/><h2>{dayAll.length ? 'Rien à afficher avec ce filtre.' : planned.has(day) ? 'Rien à faire ce jour-là.' : 'Pas encore de planning.'}</h2><p>{planned.has(day) ? 'Profitez-en.' : 'L’administrateur prépare la répartition.'}</p>{!planned.has(day) && <div className="empty-actions"><Link className="pill pill-solid" href={self ? "/moi" : "/connexion"}>{self ? "Mon espace" : "Me connecter"}</Link><Link className="ghost" href="/admin">Administration</Link></div>}</div>}
            {pool.length > 0 && <section className="pool"><div className="section-head"><h2><Hand size={18} className="inline-icon"/>À reprendre <span className="count">{pool.length}</span></h2><p className="muted">Quelqu’un ne peut pas, un coup de main ?</p></div><div className="tasks">{pool.map(e => <div key={e.id} className="pool-item"><p className="pool-date">{weekdayShort(e.date)} {dayMonth(e.date)}</p><TaskCard entry={e} owner={people[e.memberId]} mineId={self?.id} current={current} knows={mySkills.has(e.taskId)}/></div>)}</div></section>}
        </div></div>
    </>;
}
