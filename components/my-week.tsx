import { Check, Star } from 'lucide-react';
import { DoneToggle } from '@/components/action-buttons';
import { toggleDone } from '@/app/member/actions';
import { addDays, dayMonth, weekdayShort } from '@/lib/dates';
import type { Entry } from '@/services/stats';
// Ma semaine : une carte par jour, avec mes tâches cochables.
export function MyWeek({ days, entries, current, planned }: {
    days: string[];
    entries: Entry[];
    current: string;
    planned: Set<string>;
}) {
    return <div className="myweek">{days.map(date => {
        const list = entries.filter(e => e.date === date).sort((a, b) => Number(a.done) - Number(b.done) || a.taskName.localeCompare(b.taskName));
        const done = list.filter(e => e.done).length, pct = list.length ? Math.round(done / list.length * 100) : 0;
        const editable = date <= current && date >= addDays(current, -7);
        return <section key={date} className={'mday' + (date === current ? ' is-today' : '') + (date < current ? ' is-past' : '') + (list.length && done === list.length ? ' is-complete' : '')}>
            <header><div className="mday-date"><span className="dow">{weekdayShort(date)}</span><span className="dom">{dayMonth(date)}</span></div>
                {date === current && <span className="today-tag">Aujourd’hui</span>}
                {list.length > 0 && <span className="mday-count">{done}/{list.length}</span>}</header>
            {list.length > 0 && <div className="mday-bar" aria-hidden="true"><i style={{ width: pct + '%' }}/></div>}
            {!planned.has(date) ? <p className="day-empty">Pas encore planifié</p> : !list.length ? <p className="day-empty">Journée libre</p> : <ul>{list.map(e => <li key={e.id} className={e.done ? 'is-done' : ''}>
                {editable ? <DoneToggle done={e.done} label={(e.done ? 'Décocher ' : 'Marquer comme fait : ') + e.taskName} run={toggleDone.bind(null, e.id)}/> : <span className="check-static" aria-hidden="true">{e.done && <Check size={16} strokeWidth={3}/>}</span>}
                <span className="mtask"><strong>{e.taskName}</strong>{!e.label.startsWith('#') && <small>{e.label}</small>}</span>
                <span className="pts" title={`${e.weight} point${e.weight > 1 ? 's' : ''}`}>{Array.from({ length: Math.min(e.weight, 5) }, (_, i) => <Star key={i} size={10} fill="currentColor" strokeWidth={0}/>)}</span>
            </li>)}</ul>}
        </section>;
    })}</div>;
}
