import { dayMonth, weekdayShort } from '@/lib/dates';
export type Cell = { id: string; taskName: string; label: string; memberId: string };
type Props = {
    days: string[];
    planned: Set<string>;
    byDate: Record<string, Cell[]>;
    names: Record<string, string>;
    colors: Record<string, number>;
    current: string;
    mineId?: string;
    onlyMine?: boolean;
};
export function WeekCalendar({ days, planned, byDate, names, colors, current, mineId, onlyMine }: Props) {
    return <div className="week" role="list">{days.map(date => {
        const all = byDate[date] || [], list = onlyMine ? all.filter(c => c.memberId === mineId) : all;
        return <section role="listitem" key={date} className={'day' + (date === current ? ' is-today' : '') + (date < current ? ' is-past' : '')}>
            <header className="day-head"><span className="dow">{weekdayShort(date)}</span><span className="dom">{dayMonth(date)}</span>{date === current && <span className="today-tag">Aujourd’hui</span>}</header>
            {!planned.has(date) ? <p className="day-empty">Pas encore planifié</p> : !list.length ? <p className="day-empty">{onlyMine ? 'Journée libre' : 'Rien de prévu'}</p> : <ul className="slots">{list.map(c => <li key={c.id} className={'slot m' + (colors[c.memberId] ?? 0) + (c.memberId === mineId ? ' mine' : '')}>
                <span className="slot-task">{c.taskName}<small>{c.label}</small></span>
                {!onlyMine && <span className="slot-who">{c.memberId === mineId ? 'Moi' : names[c.memberId] || '—'}</span>}
            </li>)}</ul>}
        </section>;
    })}</div>;
}
