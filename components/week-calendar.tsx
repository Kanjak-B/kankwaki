import Link from 'next/link';
import { Check } from 'lucide-react';
import { dayMonth, weekdayShort } from '@/lib/dates';
import type { Entry } from '@/services/stats';
import type { Person } from '@/components/task-card';
// Tableau de la semaine : une colonne par jour (liste empilée sur mobile).
export function WeekCalendar({ days, planned, entries, people, current, mineId, onlyMine }: {
    days: string[];
    planned: Set<string>;
    entries: Entry[];
    people: Record<string, Person>;
    current: string;
    mineId?: string;
    onlyMine?: boolean;
}) {
    return <div className="week" role="list">{days.map(date => {
        const list = entries.filter(e => e.date === date && (!onlyMine || e.memberId === mineId)).sort((a, b) => a.taskName.localeCompare(b.taskName) || a.label.localeCompare(b.label));
        const done = list.filter(e => e.done).length;
        return <section role="listitem" key={date} className={'day' + (date === current ? ' is-today' : '') + (date < current ? ' is-past' : '')}>
            <Link className="day-head" href={`/?view=today&day=${date}`} title="Ouvrir cette journée"><span className="dow">{weekdayShort(date)}</span><span className="dom">{dayMonth(date)}</span>{list.length > 0 && <span className="day-prog">{done}/{list.length}</span>}</Link>
            {!planned.has(date) ? <p className="day-empty">Pas encore planifié</p> : !list.length ? <p className="day-empty">{onlyMine ? 'Journée libre' : 'Rien de prévu'}</p> : <ul className="slots">{list.map(e => { const p = people[e.memberId]; return <li key={e.id} className={'slot m' + (p?.color ?? 0) + (e.memberId === mineId ? ' mine' : '') + (e.done ? ' done' : '')}>
                <span className="slot-task">{e.done && <Check size={13} strokeWidth={3}/>}{e.taskName}{!e.label.startsWith('#') && <small>{e.label}</small>}</span>
                {!onlyMine && <span className="slot-who">{e.memberId === mineId ? 'Moi' : p?.name || '—'}</span>}
            </li>; })}</ul>}
        </section>;
    })}</div>;
}
