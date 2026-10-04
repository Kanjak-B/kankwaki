import { Award, Flame, Target, Trophy, Zap, type LucideIcon } from 'lucide-react';
import { addDays, dayMonth, startOfWeek, weekdayShort } from '@/lib/dates';
import { loadSite } from '@/lib/site';
import { scores, streak } from '@/services/stats';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mes statistiques' };
export default async function MyStatsPage() {
    const { current, self, entries, active } = await loadSite();
    const mine = entries.filter(e => e.memberId === self!.id && e.date <= current);
    const monday = startOfWeek(current), since30 = addDays(current, -29);
    const last30 = mine.filter(e => e.date >= since30), week = mine.filter(e => e.date >= monday);
    const pts = (list: typeof mine) => list.filter(e => e.done).reduce((n, e) => n + e.weight, 0);
    const rate30 = last30.length ? Math.round(last30.filter(e => e.done).length / last30.length * 100) : 0;
    const run = streak(entries, self!.id, current);
    const board = scores(entries, active.map(p => p.id), monday, addDays(monday, 6), current);
    const byTask = new Map<string, number>();
    for (const e of last30.filter(x => x.done))
        byTask.set(e.taskName, (byTask.get(e.taskName) ?? 0) + 1);
    const tasks = [...byTask.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6), maxTask = Math.max(1, ...tasks.map(t => t[1]));
    // Carte de chaleur : 8 semaines, une colonne par semaine (lundi → dimanche).
    const first = addDays(monday, -7 * 7);
    const cols = Array.from({ length: 8 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(first, w * 7 + d)));
    const level = (date: string) => { if (date > current)
        return 'f'; const list = mine.filter(e => e.date === date); if (!list.length)
        return '0'; const r = list.filter(e => e.done).length / list.length; return r === 1 ? '4' : r >= 0.67 ? '3' : r >= 0.34 ? '2' : '1'; };
    const badges: {
        icon: LucideIcon;
        title: string;
        text: string;
        on: boolean;
    }[] = [
        { icon: Flame, title: 'En feu', text: 'Série de 3 jours', on: run >= 3 },
        { icon: Zap, title: 'Marathonien', text: '20 tâches en 30 jours', on: last30.filter(e => e.done).length >= 20 },
        { icon: Target, title: 'Régulier', text: '90 % accompli sur 30 jours', on: last30.length >= 10 && rate30 >= 90 },
        { icon: Trophy, title: 'MVP', text: 'Premier de la semaine', on: board[0]?.memberId === self!.id && board[0].points > 0 },
    ];
    return <>
        <section className="tiles four">
            <div className="card tile"><span>Points · semaine</span><strong>{pts(week)}</strong></div>
            <div className="card tile"><span>Points · 30 jours</span><strong>{pts(last30)}</strong></div>
            <div className="card tile"><span>Série en cours</span><strong>{run}<Flame size={20} className="flame"/></strong></div>
            <div className="card tile"><span>Accompli · 30 jours</span><strong>{rate30}<small> %</small></strong></div>
        </section>
        <section className="two">
            <div className="card stack"><h2>Ce que je fais le plus</h2><p className="muted tiny">Tâches faites ces 30 derniers jours.</p>
                {tasks.length ? <ul className="hbars">{tasks.map(([name, count]) => <li key={name}><span>{name}</span><div className="bar"><i style={{ width: Math.round(count / maxTask * 100) + '%' }}/></div><b>{count}</b></li>)}</ul> : <p className="rest">Rien de fait pour l’instant.</p>}</div>
            <div className="card stack"><h2>Mes badges</h2>
                <ul className="badges">{badges.map(b => <li key={b.title} className={b.on ? 'on' : ''}><span className="badge-icon"><b.icon size={20}/></span><span><strong>{b.title}</strong><small>{b.text}</small></span>{b.on && <Award size={16} className="badge-ok"/>}</li>)}</ul></div>
        </section>
        <section className="card stack"><h2>Régularité · 8 semaines</h2>
            <div className="heat" role="img" aria-label="Carte de régularité des 8 dernières semaines"><div className="heat-days" aria-hidden="true">{cols[0].map(d => <span key={d}>{weekdayShort(d).slice(0, 1)}</span>)}</div>
                {cols.map((col, i) => <div className="heat-col" key={i}>{col.map(d => <i key={d} className={'h' + level(d)} title={`${weekdayShort(d)} ${dayMonth(d)}`}/>)}<small>{dayMonth(col[0])}</small></div>)}</div>
            <ul className="heat-legend"><li><i className="h0"/>Libre</li><li><i className="h1"/>Peu</li><li><i className="h3"/>Presque</li><li><i className="h4"/>Tout fait</li></ul></section>
    </>;
}
