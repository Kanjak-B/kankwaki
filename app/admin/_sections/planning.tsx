import Link from 'next/link';
import { CalendarPlus, Check, Hand, Settings, Shuffle } from 'lucide-react';
import { mutate } from '../actions';
import type { AdminData, Query } from '../_lib/data';
import { EmptyHint, PageHeader } from '../_lib/ui';
import { Avatar } from '@/components/ui-bits';
import { AutoSubmitSelect } from '@/components/auto-submit-select';
import { ConfirmButton } from '@/components/confirm-button';
import { addDays, dayMonth, startOfWeek, weekRange, weekdayShort } from '@/lib/dates';
export function Planning({ data, query }: {
    data: AdminData;
    query: Query;
}) {
    const { people, activePeople, colorOf, days, assignments, absences, week, weekDates, current, weightOfOccurrence, config, occurrences, skillsOf } = data;
    const taskOfOccurrence = new Map(occurrences.map(o => [o.id, o.taskId]));
    const base = '/admin/planning';
    const view = query.v === 'members' ? 'members' : 'days';
    const link = (extra: string) => `${base}?${extra}`;
    if (!days.length)
        return <>
            <PageHeader subtitle="Le planning n’a pas encore été généré."/>
            <EmptyHint icon={<Settings size={30} strokeWidth={1.5}/>} title="Aucun planning pour l’instant" text="Ajoutez des membres et des tâches, puis démarrez le planning depuis la configuration."/>
            <p className="center"><Link className="pill pill-solid" href="/admin/settings">Ouvrir la configuration</Link></p>
        </>;
    const dayByDate = new Map(days.map(d => [d.date, d]));
    const dateOfDay = new Map(days.map(d => [d.id, d.date]));
    const weekEntries = assignments.filter(a => { const d = dateOfDay.get(a.dayId); return d && d >= weekDates[0] && d <= weekDates[6]; });
    const weight = (a: typeof assignments[number]) => weightOfOccurrence.get(a.occurrenceId) ?? 1;
    const total = weekEntries.length, done = weekEntries.filter(a => a.doneAt).length, offered = weekEntries.filter(a => a.offered && !a.doneAt).length;
    const planned = weekDates.filter(d => dayByDate.has(d)).length;
    const loadBy = new Map(activePeople.map(p => [p.id, weekEntries.filter(a => a.memberId === p.id).reduce((n, a) => n + weight(a), 0)]));
    const totalLoad = [...loadBy.values()].reduce((n, v) => n + v, 0) || 1, max = Math.max(0, ...loadBy.values()), min = Math.min(...loadBy.values(), Infinity);
    const unbalanced = activePeople.length > 1 && total > 0 && max - min > Math.max(2, Math.ceil(totalLoad / activePeople.length * 0.25));
    const awayOn = (memberId: string, date: string) => absences.some(a => a.memberId === memberId && a.startDate <= date && date <= a.endDate);
    return <>
        <PageHeader subtitle="Décidez qui fait quoi : changez un responsable dans la liste, c’est enregistré aussitôt."/>
        <div className="cockpit-bar">
            <div className="weeknav"><Link className="ghost" href={link(`week=${addDays(week, -7)}&v=${view}`)} aria-label="Semaine précédente">‹</Link><strong>{weekRange(week)}</strong><Link className="ghost" href={link(`week=${addDays(week, 7)}&v=${view}`)} aria-label="Semaine suivante">›</Link>{week !== startOfWeek(current) && <Link className="ghost" href={link(`v=${view}`)}>Cette semaine</Link>}</div>
            <div className="seg-lite" role="tablist"><Link role="tab" aria-selected={view === 'days'} href={link(`week=${week}&v=days`)}>Par jour</Link><Link role="tab" aria-selected={view === 'members'} href={link(`week=${week}&v=members`)}>Par membre</Link></div>
            <div className="cockpit-actions">
                <form action={mutate}><input type="hidden" name="kind" value="shuffle"/><input type="hidden" name="from" value={weekDates[0]}/><input type="hidden" name="to" value={weekDates[6]}/><ConfirmButton className="pill" message="Redistribuer équitablement les tâches non faites de cette semaine, jours passés exclus ?"><Shuffle size={15}/>Rééquilibrer la semaine</ConfirmButton></form>
                {config?.active && <form action={mutate}><input type="hidden" name="kind" value="extend"/><ConfirmButton className="pill" message="Ajouter immédiatement un bloc de jours au planning ?"><CalendarPlus size={15}/>Prolonger</ConfirmButton></form>}
            </div>
        </div>

        <section className="kpis small">
            <div className="card kpi"><div><span>Tâches</span><strong>{total}</strong></div></div>
            <div className="card kpi"><div><span>Faites</span><strong>{total ? Math.round(done / total * 100) : 0} %</strong></div></div>
            <div className="card kpi"><div><span>À reprendre</span><strong>{offered}</strong></div></div>
            <div className="card kpi"><div><span>Jours planifiés</span><strong>{planned}/7</strong></div></div>
        </section>

        <section className="card balance">
            <div className="balance-head"><h3>Équilibre de la semaine</h3>{total > 0 && <span className={'tag ' + (unbalanced ? 'warn' : 'ok')}>{unbalanced ? `Écart de ${max - min} pt` : 'Équilibré'}</span>}</div>
            {activePeople.map(p => <div className={'load m' + colorOf[p.id]} key={p.id}><Avatar name={p.name} icon={p.icon} color={colorOf[p.id]} size="sm"/><span>{p.name}</span><div className="bar"><i style={{ width: Math.round((loadBy.get(p.id) ?? 0) / totalLoad * 100) + '%' }}/></div><b>{loadBy.get(p.id) ?? 0} pt</b></div>)}
            {unbalanced && <p className="hint">Astuce : « Rééquilibrer la semaine » redistribue les tâches non faites pour réduire l’écart.</p>}
        </section>

        {view === 'days' && <div className="admin-week">{weekDates.map(date => { const day = dayByDate.get(date); const list = day ? assignments.filter(a => a.dayId === day.id).sort((a, b) => a.taskName.localeCompare(b.taskName) || a.label.localeCompare(b.label)) : []; return <section className={'admin-day' + (date === current ? ' is-today' : '') + (date < current ? ' is-past' : '')} key={date}>
            <header className="admin-day-head"><div><strong>{weekdayShort(date)} {dayMonth(date)}</strong>{date === current && <span className="tag ok">Aujourd’hui</span>}{day && <span className="tag">{list.filter(a => a.doneAt).length}/{list.length} faites</span>}</div>
                {day && date >= current && <form action={mutate}><input type="hidden" name="kind" value="shuffle"/><input type="hidden" name="from" value={date}/><input type="hidden" name="to" value={date}/><button className="icon-btn" title="Redistribuer cette journée" aria-label="Redistribuer cette journée"><Shuffle size={15}/></button></form>}</header>
            {!day ? <p className="rest">Pas encore planifié.</p> : list.map(a => { const owner = people.find(p => p.id === a.memberId); return <div className={'assign-row' + (a.doneAt ? ' is-done' : '')} key={a.id}>
                <span className="assign-task">{a.doneAt && <Check size={15} className="done-mark"/>}<strong>{a.taskName}</strong>{!a.label.startsWith('#') && <small>{a.label}</small>}{a.offered && !a.doneAt && <span className="tag warn"><Hand size={11}/>À reprendre</span>}</span>
                <form action={mutate}><input type="hidden" name="kind" value="assignment"/><input type="hidden" name="id" value={a.id}/><AutoSubmitSelect name="memberId" defaultValue={a.memberId} aria-label={`Responsable de ${a.taskName} ${a.label}`}>{!owner?.active && <option value={a.memberId} disabled>{owner?.name || 'Membre'} (désactivé)</option>}{activePeople.filter(p => p.id === a.memberId || skillsOf.get(taskOfOccurrence.get(a.occurrenceId) ?? '')?.has(p.id)).map(p => <option value={p.id} key={p.id}>{p.name}{awayOn(p.id, date) ? ' (absent)' : ''}</option>)}</AutoSubmitSelect></form></div>; })}</section>; })}</div>}

        {view === 'members' && <div className="member-cols">{activePeople.map(p => { const mine = weekEntries.filter(a => a.memberId === p.id); return <section className={'card col m' + colorOf[p.id]} key={p.id}>
            <header><Avatar name={p.name} icon={p.icon} color={colorOf[p.id]} size="md"/><div><strong>{p.name}</strong><small>{mine.length} tâche{mine.length > 1 ? 's' : ''} · {loadBy.get(p.id) ?? 0} pt</small></div></header>
            {weekDates.map(date => { const dayId = dayByDate.get(date)?.id; const list = mine.filter(a => a.dayId === dayId); return <div className="col-day" key={date}><span className="col-date">{weekdayShort(date)} {date.slice(8)}{awayOn(p.id, date) ? ' · absent' : ''}</span>{list.length ? list.map(a => <span key={a.id} className={'slot m' + colorOf[p.id] + (a.doneAt ? ' done' : '')}>{a.taskName}{!a.label.startsWith('#') && <small>{a.label}</small>}</span>) : <span className="col-none">—</span>}</div>; })}
        </section>; })}</div>}
    </>;
}
