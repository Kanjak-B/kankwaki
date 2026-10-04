import Link from 'next/link';
import { addDays, isCivilDate, startOfWeek, weekDaysOf, weekRange } from '@/lib/dates';
import { link } from '@/lib/links';
import { loadSite } from '@/lib/site';
import { MyWeek } from '@/components/my-week';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Ma semaine' };
export default async function MyWeekPage({ searchParams }: {
    searchParams: Promise<{
        week?: string;
    }>;
}) {
    const query = await searchParams;
    const { current, self, entries, planned } = await loadSite();
    const week = startOfWeek(isCivilDate(query.week) ? query.week : current);
    const dates = weekDaysOf(week);
    const mine = entries.filter(e => e.memberId === self!.id && e.date >= dates[0] && e.date <= dates[6]);
    const done = mine.filter(e => e.done).length, points = mine.reduce((n, e) => n + e.weight, 0), earned = mine.filter(e => e.done).reduce((n, e) => n + e.weight, 0);
    const pct = mine.length ? Math.round(done / mine.length * 100) : 0;
    const here = (w?: string) => link('/moi/semaine', { week: w });
    return <>
        <div className="page-head tight"><div><p className="eyebrow">Ma semaine</p><h2 className="big">{weekRange(week)}</h2></div>
            <div className="day-nav"><Link className="ghost" href={here(addDays(week, -7))} aria-label="Semaine précédente">‹</Link>{week !== startOfWeek(current) && <Link className="ghost" href={here()}>Cette semaine</Link>}<Link className="ghost" href={here(addDays(week, 7))} aria-label="Semaine suivante">›</Link></div></div>
        <section className="card week-summary">
            <div className="ws-item"><b>{mine.length}</b><span>tâche{mine.length > 1 ? 's' : ''}</span></div>
            <div className="ws-item"><b>{earned}<small>/{points}</small></b><span>points gagnés</span></div>
            <div className="ws-item"><b>{pct} %</b><span>accompli</span></div>
            <div className="ws-bar" aria-hidden="true"><i style={{ width: pct + '%' }}/></div>
        </section>
        <MyWeek days={dates} entries={mine} current={current} planned={planned}/>
    </>;
}
