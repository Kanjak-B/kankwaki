import Link from 'next/link';
import { monthGrid, monthLabel } from '@/lib/dates';
import type { Entry } from '@/services/stats';
import type { Person } from '@/components/task-card';
const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
// Calendrier mensuel façon « date picker » : cercle sur le jour, bande sur la semaine, points = tâches.
export function MonthCalendar({ month, current, selected, range, entries, people, mineId, prevHref, nextHref, hrefFor }: {
    month: string;
    current: string;
    selected?: string;
    range?: [string, string];
    entries: Entry[];
    people: Record<string, Person>;
    mineId?: string;
    prevHref: string;
    nextHref: string;
    hrefFor: (date: string) => string;
}) {
    const byDate = new Map<string, Entry[]>();
    for (const e of entries)
        byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
    return <div className="cal">
        <div className="cal-head"><h2>{monthLabel(month)}</h2><div><Link href={prevHref} aria-label="Mois précédent">‹</Link><Link href={nextHref} aria-label="Mois suivant">›</Link></div></div>
        <div className="cal-grid cal-dow" aria-hidden="true">{WEEKDAYS.map((d, i) => <span key={i}>{d}</span>)}</div>
        {monthGrid(month).map((week, i) => <div className="cal-grid" key={i}>{week.map((date, j) => {
            if (!date)
                return <span key={j} className="cal-blank"/>;
            const list = byDate.get(date) ?? [], inRange = range && date >= range[0] && date <= range[1];
            const colors = [...new Set(list.map(e => people[e.memberId]?.color ?? 0))].slice(0, 3);
            const cls = ['cal-day', date === current && 'is-today', date === selected && 'is-selected', inRange && 'in-range', range && date === range[0] && 'range-start', range && date === range[1] && 'range-end', list.length && list.every(e => e.done) && 'is-complete', list.some(e => e.memberId === mineId) && 'has-mine'].filter(Boolean).join(' ');
            return <Link key={j} href={hrefFor(date)} className={cls} aria-current={date === current ? 'date' : undefined} aria-label={`${date}${list.length ? ', ' + list.length + ' tâches' : ''}`}><span className="n">{Number(date.slice(8))}</span><span className="dots">{colors.map(c => <i key={c} className={'m' + c}/>)}</span></Link>;
        })}</div>)}
    </div>;
}
