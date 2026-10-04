import Link from 'next/link';
import { ArrowRight, Hand, Sparkles } from 'lucide-react';
import { dayMonth, displayDate, weekdayShort } from '@/lib/dates';
import { loadSite } from '@/lib/site';
import { TaskCard } from '@/components/task-card';
import { Ring } from '@/components/ui-bits';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mon espace' };
export default async function MeToday({ searchParams }: {
    searchParams: Promise<{
        info?: string;
        error?: string;
    }>;
}) {
    const query = await searchParams;
    const { current, self, people, entries, planned, pool, mySkills } = await loadSite();
    const mine = entries.filter(e => e.memberId === self!.id);
    const todays = mine.filter(e => e.date === current).sort((a, b) => Number(a.done) - Number(b.done) || a.taskName.localeCompare(b.taskName));
    const done = todays.filter(e => e.done).length;
    const next = mine.filter(e => e.date > current && !e.done).sort((a, b) => a.date.localeCompare(b.date) || a.taskName.localeCompare(b.taskName)).slice(0, 4);
    const takeable = pool.filter(e => e.memberId !== self!.id && mySkills.has(e.taskId));
    return <>
        {query.info && <p role="status" className="success">{query.info}</p>}
        {query.error && <p role="alert" className="notice">{query.error}</p>}
        <section className="card today-panel">
            <div className="today-panel-text"><p className="eyebrow">{displayDate(current)}</p><h2>{!planned.has(current) ? 'Le planning du jour n’est pas encore généré.' : !todays.length ? 'Journée libre, profite !' : done === todays.length ? 'Tout est fait, bravo !' : `${todays.length - done} tâche${todays.length - done > 1 ? 's' : ''} à faire aujourd’hui`}</h2><p className="muted">{todays.length ? 'Coche une tâche dès qu’elle est terminée.' : 'Rien ne t’est attribué aujourd’hui.'}</p></div>
            {todays.length > 0 && <Ring value={done} max={todays.length} size={104} label="tâches faites"/>}
        </section>
        {todays.length > 0 ? <section className="tasks">{todays.map(e => <TaskCard key={e.id} entry={e} owner={people[e.memberId]} mineId={self!.id} current={current}/>)}</section> : planned.has(current) && <div className="empty small"><Sparkles size={28} strokeWidth={1.5}/><p>Rien pour toi aujourd’hui.</p></div>}

        {next.length > 0 && <section className="card upcoming"><div className="section-head"><h2>À venir</h2><Link className="ghost" href="/moi/semaine">Voir ma semaine <ArrowRight size={14}/></Link></div>
            <ul>{next.map(e => <li key={e.id}><span className="up-date"><b>{weekdayShort(e.date)}</b>{dayMonth(e.date)}</span><span className="up-task">{e.taskName}{!e.label.startsWith('#') && <small>{e.label}</small>}</span></li>)}</ul></section>}

        {takeable.length > 0 && <section className="pool"><div className="section-head"><h2><Hand size={18} className="inline-icon"/>Tu peux donner un coup de main <span className="count">{takeable.length}</span></h2></div><div className="tasks">{takeable.map(e => <div key={e.id} className="pool-item"><p className="pool-date">{weekdayShort(e.date)} {dayMonth(e.date)}</p><TaskCard entry={e} owner={people[e.memberId]} mineId={self!.id} current={current} knows/></div>)}</div></section>}
    </>;
}
