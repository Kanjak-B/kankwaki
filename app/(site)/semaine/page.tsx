import Link from 'next/link';
import { addDays, addMonths, isCivilDate, monthStart, startOfWeek, weekDaysOf, weekRange } from '@/lib/dates';
import { link } from '@/lib/links';
import { loadSite } from '@/lib/site';
import { MonthCalendar } from '@/components/month-calendar';
import { WeekCalendar } from '@/components/week-calendar';
import { Avatar } from '@/components/ui-bits';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Semaine' };
export default async function WeekPage({ searchParams }: {
    searchParams: Promise<{
        week?: string;
        m?: string;
    }>;
}) {
    const query = await searchParams;
    const { current, active, people, self, entries, planned } = await loadSite();
    const week = startOfWeek(isCivilDate(query.week) ? query.week : current);
    const dates = weekDaysOf(week);
    const month = isCivilDate(query.m) ? monthStart(query.m) : monthStart(addDays(week, 3));
    const weekEntries = entries.filter(e => e.date >= dates[0] && e.date <= dates[6]);
    const here = (extra: Record<string, string | undefined>) => link('/semaine', extra);
    return <div className="split">
        <aside className="side card"><MonthCalendar month={month} current={current} range={[dates[0], dates[6]]} entries={entries} people={people} mineId={self?.id} prevHref={here({ week, m: addMonths(month, -1) })} nextHref={here({ week, m: addMonths(month, 1) })} hrefFor={d => here({ week: d, m: month })}/></aside>
        <div className="main">
            <div className="page-head"><div><p className="eyebrow">Semaine</p><h1>{weekRange(week)}</h1></div>
                <div className="day-nav"><Link className="ghost" href={here({ week: addDays(week, -7) })} aria-label="Semaine précédente">‹</Link>{week !== startOfWeek(current) && <Link className="ghost" href="/semaine">Cette semaine</Link>}<Link className="ghost" href={here({ week: addDays(week, 7) })} aria-label="Semaine suivante">›</Link></div></div>
            <ul className="legend">{active.map(p => <li key={p.id} className={'chip m' + people[p.id].color}><Avatar name={p.name} icon={p.icon} color={people[p.id].color} size="sm"/>{p.name}<b>{weekEntries.filter(e => e.memberId === p.id).length}</b></li>)}</ul>
            <WeekCalendar days={dates} planned={planned} entries={weekEntries} people={people} current={current} mineId={self?.id}/>
        </div>
    </div>;
}
