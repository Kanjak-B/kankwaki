import Link from 'next/link';
import { CalendarPlus, Download, RefreshCw, TriangleAlert } from 'lucide-react';
import { mutate } from '../actions';
import type { AdminData } from '../_lib/data';
import { PageHeader } from '../_lib/ui';
import { Avatar, Ring } from '@/components/ui-bits';
import { ConfirmButton } from '@/components/confirm-button';
import { addDays, diffDays } from '@/lib/dates';
import { entriesSince } from '@/services/stats';
export async function Overview({ data }: {
    data: AdminData;
}) {
    const { activePeople, colorOf, tasks, occurrences, config, references, days, current, skillsOf } = data;
    const entries = await entriesSince(addDays(current, -7));
    const todayAll = entries.filter(e => e.date === current), todayDone = todayAll.filter(e => e.done).length;
    const past = entries.filter(e => e.date >= addDays(current, -6) && e.date <= current), rate = past.length ? Math.round(past.filter(e => e.done).length / past.length * 100) : null;
    const upcoming = entries.filter(e => e.date >= current && e.date <= addDays(current, 6));
    const loadBy = new Map(activePeople.map(p => [p.id, upcoming.filter(e => e.memberId === p.id).reduce((n, e) => n + e.weight, 0)]));
    const totalLoad = [...loadBy.values()].reduce((n, v) => n + v, 0) || 1, maxLoad = Math.max(0, ...loadBy.values()), minLoad = Math.min(...loadBy.values(), Infinity);
    const lastDay = days.at(-1)?.date, remaining = lastDay ? diffDays(current, lastDay) : -1;
    const pool = entries.filter(e => e.offered && !e.done && e.date >= current).length;
    const alerts: {
        text: string;
        href?: string;
    }[] = [];
    if (!config?.active)
        alerts.push({ text: 'Le planning n’est pas encore démarré.', href: '/admin/settings' });
    else if (remaining < 0)
        alerts.push({ text: 'Le planning est terminé : prolongez-le.' });
    else if (remaining < 3)
        alerts.push({ text: `Le planning s’arrête dans ${remaining} jour${remaining > 1 ? 's' : ''}.` });
    const noPin = activePeople.filter(p => !p.pinHash);
    if (noPin.length)
        alerts.push({ text: `${noPin.length} membre${noPin.length > 1 ? 's' : ''} sans code (${noPin.map(p => p.name).join(', ')}) : pas d’espace perso.`, href: '/admin/members' });
    for (const t of tasks.filter(x => x.active))
        if (!activePeople.some(p => skillsOf.get(t.id)?.has(p.id)))
            alerts.push({ text: `Personne ne sait faire « ${t.name} ».`, href: `/admin/tasks?edit=${t.id}` });
    for (const p of activePeople)
        if (tasks.some(t => t.active) && !tasks.some(t => t.active && skillsOf.get(t.id)?.has(p.id)))
            alerts.push({ text: `${p.name} ne sait faire aucune tâche : elle ou il ne recevra rien.`, href: `/admin/members?edit=${p.id}` });
    if (config?.mode === 'FIXED' && tasks.some(t => t.active) && occurrences.some(o => { const t = tasks.find(x => x.id === o.taskId); return t?.active && o.position <= t.occurrencesPerDay && !references.some(r => r.occurrenceId === o.id); }))
        alerts.push({ text: 'Mode fixe : certaines occurrences n’ont pas de responsable.', href: '/admin/settings#reference' });
    if (!activePeople.length)
        alerts.push({ text: 'Aucun membre actif.', href: '/admin/members?new=1' });
    if (!tasks.some(t => t.active))
        alerts.push({ text: 'Aucune tâche active.', href: '/admin/tasks?new=1' });
    return <>
        <PageHeader subtitle="L’état de la maison en un coup d’œil, et ce qui demande votre attention."/>
        {alerts.length > 0 && <div className="alerts">{alerts.map(a => <p key={a.text} className="alert"><TriangleAlert size={16}/>{a.text}{a.href && <Link href={a.href}>Corriger ›</Link>}</p>)}</div>}
        <section className="kpis">
            <div className="card kpi"><Ring value={todayDone} max={todayAll.length} size={96}/><div><span>Aujourd’hui</span><strong>{todayAll.length ? `${todayDone} sur ${todayAll.length}` : 'Rien de prévu'}</strong></div></div>
            <div className="card kpi"><div><span>Réussite · 7 jours</span><strong>{rate === null ? '—' : rate + ' %'}</strong></div></div>
            <div className="card kpi"><div><span>Planning restant</span><strong>{lastDay ? (remaining < 0 ? 'Terminé' : remaining + ' jour' + (remaining > 1 ? 's' : '')) : '—'}</strong></div></div>
            <div className="card kpi"><div><span>À reprendre</span><strong>{pool}</strong></div></div>
        </section>
        <section className="two">
            <div className="card stack"><h2>Charge des 7 prochains jours</h2>
                {activePeople.length ? activePeople.map(p => <div className={'load m' + colorOf[p.id]} key={p.id}><Avatar name={p.name} icon={p.icon} color={colorOf[p.id]} size="sm"/><span>{p.name}</span><div className="bar"><i style={{ width: Math.round((loadBy.get(p.id) ?? 0) / totalLoad * 100) + '%' }}/></div><b>{loadBy.get(p.id) ?? 0} pt</b></div>) : <p className="rest">Aucun membre actif.</p>}
                {activePeople.length > 1 && upcoming.length > 0 && <p className="tiny">{maxLoad - minLoad <= Math.max(2, Math.ceil(totalLoad / activePeople.length * 0.25)) ? 'La répartition est équilibrée.' : `Écart de ${maxLoad - minLoad} pt entre le plus et le moins chargé.`}</p>}</div>
            <div className="card stack"><h2>Actions rapides</h2>
                <form action={mutate}><input type="hidden" name="kind" value="extend"/><ConfirmButton className="pill pill-solid wide" message="Ajouter immédiatement un bloc de jours au planning ?"><CalendarPlus size={16}/>Prolonger le planning</ConfirmButton></form>
                <form action={mutate}><input type="hidden" name="kind" value="sync"/><button className="pill wide"><RefreshCw size={16}/>Resynchroniser le planning à venir</button></form>
                <a className="pill wide" href="/api/admin/export"><Download size={16}/>Exporter une sauvegarde (JSON)</a>
                <p className="tiny">La resynchronisation applique les changements de tâches, de membres, de compétences et d’absences aux jours à venir. Les tâches déjà faites ne sont jamais modifiées.</p></div>
        </section>
    </>;
}
