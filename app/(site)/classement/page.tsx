import Link from 'next/link';
import { ChefHat, Crown, Flame, Flag, Medal, Minus, Scale, TrendingDown, TrendingUp } from 'lucide-react';
import { addDays, addMonths, isCivilDate, lastOfMonth, monthLabel, monthStart, startOfWeek, weekRange } from '@/lib/dates';
import { link } from '@/lib/links';
import { loadSite } from '@/lib/site';
import { scores } from '@/services/stats';
import { Avatar } from '@/components/ui-bits';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Classement' };
export default async function RankingPage({ searchParams }: {
    searchParams: Promise<{
        p?: string;
        d?: string;
    }>;
}) {
    const query = await searchParams;
    const { current, active, people, self, entries } = await loadSite();
    const period = query.p === 'month' ? 'month' : 'week';
    const base = isCivilDate(query.d) ? query.d : current;
    const range: [string, string] = period === 'week' ? [startOfWeek(base), addDays(startOfWeek(base), 6)] : [monthStart(base), lastOfMonth(monthStart(base))];
    const previous: [string, string] = period === 'week' ? [addDays(range[0], -7), addDays(range[0], -1)] : [addMonths(range[0], -1), addDays(range[0], -1)];
    const label = period === 'week' ? weekRange(range[0]) : monthLabel(range[0]);
    const ids = active.map(p => p.id);
    const board = scores(entries, ids, range[0], range[1], current), before = new Map(scores(entries, ids, previous[0], previous[1], current).map(b => [b.memberId, b.points]));
    const inRange = entries.filter(e => e.date >= range[0] && e.date <= range[1]);
    const planned = new Map(ids.map(id => [id, inRange.filter(e => e.memberId === id).reduce((n, e) => n + e.weight, 0)]));
    const totalPlanned = [...planned.values()].reduce((n, v) => n + v, 0) || 1;
    const started = board.some(b => b.points > 0);
    const mvp = started ? board[0] : undefined;
    const streakKing = [...board].sort((a, b) => b.streak - a.streak)[0];
    const byTask = new Map<string, number>();
    for (const e of inRange.filter(x => x.done))
        byTask.set(e.taskName, (byTask.get(e.taskName) ?? 0) + 1);
    const topTask = [...byTask.entries()].sort((a, b) => b[1] - a[1])[0];
    const loads = [...planned.values()], spread = loads.length > 1 ? Math.max(...loads) - Math.min(...loads) : 0, balanced = loads.length < 2 || spread <= Math.max(2, Math.ceil(totalPlanned / loads.length * 0.25));
    const here = (extra: Record<string, string | undefined>) => link('/classement', { p: period === 'month' ? 'month' : undefined, ...extra });
    const shift = (dir: 1 | -1) => period === 'week' ? addDays(range[0], 7 * dir) : addMonths(range[0], dir);
    const top3 = [board[1], board[0], board[2]];
    return <div className="ranking">
        <div className="page-head"><div><p className="eyebrow">Classement</p><h1>Qui assure le plus ?</h1></div>
            <div className="seg-lite" role="tablist"><Link role="tab" aria-selected={period === 'week'} href={link('/classement')}>Semaine</Link><Link role="tab" aria-selected={period === 'month'} href={link('/classement', { p: 'month' })}>Mois</Link></div></div>
        <div className="weeknav"><Link className="ghost" href={here({ d: shift(-1) })} aria-label="Période précédente">‹</Link><strong>{label}</strong><Link className="ghost" href={here({ d: shift(1) })} aria-label="Période suivante">›</Link>{range[0] !== (period === 'week' ? startOfWeek(current) : monthStart(current)) && <Link className="ghost" href={here({})}>{period === 'week' ? 'Cette semaine' : 'Ce mois'}</Link>}</div>

        {started ? <section className="podium" aria-label="Podium">{top3.map((b, i) => { const rank = i === 1 ? 1 : i === 0 ? 2 : 3; const p = b && people[b.memberId]; return b && p ? <div key={b.memberId} className={`step step-${rank} m${p.color}`}>
            {rank === 1 && <Crown className="crown" size={26}/>}
            <Avatar name={p.name} icon={p.icon} color={p.color} size="lg"/><strong>{p.name}</strong><span>{b.points} pt{b.points > 1 ? 's' : ''}</span>
            <div className="block"><Medal size={26} className={'medal medal-' + rank}/><b>{rank}</b></div></div> : <div key={i} className="step"/>; })}</section> : <div className="card empty"><Flag size={34} strokeWidth={1.5}/><h2>La course n’a pas encore commencé.</h2><p>Les points arrivent dès que des tâches sont cochées.</p></div>}

        <section className="highlights">
            <div className="card highlight"><span className="hl-icon"><Crown size={18}/></span><div><small>MVP</small><strong>{mvp ? people[mvp.memberId].name : '—'}</strong><span>{mvp ? `${mvp.points} points` : 'Pas encore de points'}</span></div></div>
            <div className="card highlight"><span className="hl-icon flame"><Flame size={18}/></span><div><small>Plus longue série</small><strong>{streakKing && streakKing.streak > 0 ? people[streakKing.memberId].name : '—'}</strong><span>{streakKing && streakKing.streak > 0 ? `${streakKing.streak} jour${streakKing.streak > 1 ? 's' : ''} d’affilée` : 'Aucune série en cours'}</span></div></div>
            <div className="card highlight"><span className="hl-icon"><ChefHat size={18}/></span><div><small>Tâche reine</small><strong>{topTask ? topTask[0] : '—'}</strong><span>{topTask ? `${topTask[1]} fois sur la période` : 'Rien de fait pour l’instant'}</span></div></div>
        </section>

        <section className="card rows" aria-label="Classement détaillé">{board.map((b, i) => { const p = people[b.memberId]; const delta = b.points - (before.get(b.memberId) ?? 0); const rate = b.total ? Math.round(b.done / b.total * 100) : 0; return <div key={b.memberId} className={'row m' + p.color + (b.memberId === self?.id ? ' is-me' : '')}>
            <span className={'rank r' + (i + 1)}>{i + 1}</span><Avatar name={p.name} icon={p.icon} color={p.color}/>
            <div className="row-main"><strong>{p.name}{b.memberId === self?.id && <em className="you">vous</em>}{b.streak >= 3 && <em className="streak" title="Série en cours"><Flame size={13}/>{b.streak}</em>}</strong>
                <div className="bar" title={`${b.done} faites sur ${b.total}`}><i style={{ width: rate + '%' }}/></div>
                <small>{b.done}/{b.total} faites · {rate} %</small></div>
            <div className="score"><b>{b.points}</b><small>pts</small>{delta !== 0 ? <span className={'trend ' + (delta > 0 ? 'up' : 'down')}>{delta > 0 ? <TrendingUp size={13}/> : <TrendingDown size={13}/>}{Math.abs(delta)}</span> : <span className="trend"><Minus size={13}/></span>}</div>
        </div>; })}</section>

        <section className="card fairness">
            <div className="balance-head"><h2><Scale size={18} className="inline-icon"/>Équilibre de la charge</h2><span className={'tag ' + (balanced ? 'ok' : 'warn')}>{balanced ? 'Équilibré' : `Écart de ${spread} pt`}</span></div>
            <div className="stack-bar" role="img" aria-label="Part de la charge par membre">{board.map(b => <i key={b.memberId} className={'m' + people[b.memberId].color} style={{ width: Math.round((planned.get(b.memberId) ?? 0) / totalPlanned * 100) + '%' }} title={`${people[b.memberId].name} : ${planned.get(b.memberId) ?? 0} pt`}/>)}</div>
            <ul className="stack-legend">{board.map(b => <li key={b.memberId} className={'m' + people[b.memberId].color}><span className="dot"/>{people[b.memberId].name}<b>{Math.round((planned.get(b.memberId) ?? 0) / totalPlanned * 100)} %</b></li>)}</ul>
            <p className="muted tiny">Points = difficulté des tâches faites. La charge tient compte des compétences de chacun, de la difficulté et des absences.</p>
        </section>
    </div>;
}
