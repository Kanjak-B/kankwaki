import Link from 'next/link';
import { asc } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { CalendarDays, Download, History, LayoutDashboard, ListChecks, RefreshCw, Settings, Shuffle, TriangleAlert, Users, Wand2, CalendarPlus, ArrowUpRight, LogOut } from 'lucide-react';
import { database } from '@/db';
import * as s from '@/db/schema';
import { requireAdmin } from '@/lib/auth';
import { mutate, logout } from '../actions';
import { addDays, dayMonth, diffDays, isCivilDate, startOfWeek, timeLabel, today, weekRange, weekdayShort } from '@/lib/dates';
import { ConfirmButton } from '@/components/confirm-button';
import { AutoSubmitSelect } from '@/components/auto-submit-select';
import { IconPicker } from '@/components/icon-picker';
import { Avatar, PALETTE, Ring } from '@/components/ui-bits';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { entriesSince } from '@/services/stats';
import { recentActivity } from '@/services/activity';
const SECTIONS = [
    { key: 'overview', label: 'Aperçu', title: 'Vue d’ensemble', icon: LayoutDashboard },
    { key: 'members', label: 'Membres', title: 'Les membres de la maison', icon: Users },
    { key: 'tasks', label: 'Tâches', title: 'Les tâches du quotidien', icon: ListChecks },
    { key: 'planning', label: 'Planning', title: 'Le calendrier de la maison', icon: CalendarDays },
    { key: 'settings', label: 'Configuration', title: 'Les règles du planning', icon: Settings },
    { key: 'journal', label: 'Journal', title: 'Journal d’activité', icon: History },
] as const;
const KIND_LABEL: Record<string, string> = { login: 'Connexion', member: 'Membre', task: 'Tâche', planning: 'Planning', config: 'Configuration', assign: 'Assignation', absence: 'Absence', done: 'Tâche faite', offer: 'À reprendre', take: 'Reprise' };
export default async function Section({ params, searchParams }: {
    params: Promise<{
        section: string;
    }>;
    searchParams: Promise<{
        week?: string;
        error?: string;
        saved?: string;
        info?: string;
    }>;
}) {
    await requireAdmin();
    const { section } = await params;
    const meta = SECTIONS.find(x => x.key === section);
    if (!meta)
        notFound();
    const query = await searchParams;
    const db = database();
    const [people, tasks, occurrences, config, references, days, assignments, house, absences] = await Promise.all([db.select().from(s.members), db.select().from(s.tasks), db.select().from(s.occurrences), db.select().from(s.configs).get(), db.select().from(s.fixed), db.select().from(s.days).orderBy(asc(s.days.date)), db.select().from(s.assignments), db.select().from(s.houses).get(), db.select().from(s.absences)]);
    const timezone = house?.timezone || 'Africa/Johannesburg';
    const current = today(timezone);
    const week = startOfWeek(isCivilDate(query.week) ? query.week : current);
    const weekDates = Array.from({ length: 7 }, (_, i) => addDays(week, i));
    const sortedPeople = [...people].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    const colorOf = Object.fromEntries(sortedPeople.map((p, i) => [p.id, i % PALETTE]));
    const activePeople = sortedPeople.filter(p => p.active);
    return <main className="shell">
        <header className="admin-top"><Link className="brand" href="/admin"><Logo size={32}/><span>Kankwaki</span><em>Administration</em></Link>
            <div className="topbar-actions"><Link className="ghost" href="/">Voir le site <ArrowUpRight size={14}/></Link><form action={logout}><button className="ghost"><LogOut size={15}/>Déconnexion</button></form></div></header>
        <nav aria-label="Sections">{SECTIONS.map(x => <Link key={x.key} aria-current={section === x.key ? 'page' : undefined} href={'/admin/' + x.key}><x.icon size={16}/>{x.label}</Link>)}</nav>
        <h1>{meta.title}</h1>
        {query.error && <p role="alert" className="notice">{query.error}</p>}
        {query.saved && <p role="status" className="success">{query.info || 'Modifications enregistrées.'}</p>}

        {section === 'overview' && await Overview()}

        {section === 'members' && <>
            <div className="grid">{[...sortedPeople, { id: '', name: '', active: true, pinHash: null as string | null, icon: null as string | null }].map(p => <form className="panel stack" action={mutate} key={p.id}>
                <input type="hidden" name="kind" value="member"/><input type="hidden" name="id" value={p.id}/>
                <div className="panel-head">{p.id ? <Avatar name={p.name} icon={p.icon} color={colorOf[p.id] ?? 0} size="md"/> : null}<h2>{p.id ? p.name : 'Ajouter un membre'}</h2>{p.id && !p.active && <span className="chip-warn">Inactif</span>}</div>
                <label>Nom<input name="name" defaultValue={p.name} maxLength={100} required/></label>
                <IconPicker value={p.icon}/>
                <label>Code personnel (4 à 6 chiffres){p.pinHash ? ' · défini' : ''}<input name="pin" inputMode="numeric" pattern="\d{4,6}" autoComplete="off" placeholder={p.pinHash ? 'Laisser vide pour conserver' : 'Donne accès à l’espace perso'}/></label>
                {p.pinHash && <label className="check"><input type="checkbox" name="clearPin"/> Supprimer le code</label>}
                <label className="check"><input type="checkbox" name="active" defaultChecked={p.active}/> Membre actif</label>
                <div className="row-actions"><Button type="submit">{p.id ? 'Enregistrer' : 'Ajouter'}</Button>{p.id && <ConfirmButton className="danger" name="intent" value="delete" formNoValidate message={'Supprimer ' + p.name + ' ? Ses tâches à venir seront redistribuées.'}>Supprimer</ConfirmButton>}</div>
            </form>)}</div>
            <h2 className="section-title">Absences</h2><p>Une absence redistribue équitablement les tâches concernées et exclut la personne des prochaines générations.</p>
            <div className="grid"><form className="panel stack" action={mutate}><input type="hidden" name="kind" value="absence"/>
                <label>Membre<select name="memberId" required defaultValue=""><option value="" disabled>Choisir</option>{activePeople.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
                <div className="inline-form"><label>Du<input type="date" name="from" defaultValue={current} required/></label><label>Au<input type="date" name="to" defaultValue={current} required/></label></div>
                <Button type="submit">Déclarer l’absence</Button></form>
                <div className="panel stack"><h3>En cours et à venir</h3>
                    {absences.filter(a => a.endDate >= current).sort((a, b) => a.startDate.localeCompare(b.startDate)).map(a => <form action={mutate} className="absence" key={a.id}><input type="hidden" name="kind" value="deleteAbsence"/><input type="hidden" name="id" value={a.id}/><span>{people.find(p => p.id === a.memberId)?.name} · {dayMonth(a.startDate)} → {dayMonth(a.endDate)}</span><button className="danger" formNoValidate>Supprimer</button></form>)}
                    {!absences.some(a => a.endDate >= current) && <p className="rest">Aucune absence prévue.</p>}</div></div>
        </>}

        {section === 'tasks' && <div className="grid">{[...tasks, { id: '', name: '', active: true, occurrencesPerDay: 1, weight: 1 }].map(t => <form className="panel stack" action={mutate} key={t.id}>
            <input type="hidden" name="kind" value="task"/><input type="hidden" name="id" value={t.id}/>
            <div className="panel-head"><h2>{t.id ? t.name : 'Ajouter une tâche'}</h2>{t.id && !t.active && <span className="chip-warn">Inactive</span>}</div>
            <label>Nom<input name="name" defaultValue={t.name} maxLength={100} required/></label>
            <div className="inline-form"><label>Difficulté (1 à 5 pts)<input type="number" name="weight" defaultValue={t.weight} min={1} max={5} required/></label><label>Fois par jour<input type="number" name="count" defaultValue={t.occurrencesPerDay} min={1} max={24} required/></label></div>
            <label>Libellés séparés par une virgule<input name="labels" placeholder="midi, soir" defaultValue={occurrences.filter(o => o.taskId === t.id && o.position <= t.occurrencesPerDay).sort((a, b) => a.position - b.position).map(o => o.label).join(', ')}/></label>
            <label className="check"><input type="checkbox" name="active" defaultChecked={t.active}/> Tâche active</label>
            <div className="row-actions"><Button type="submit">{t.id ? 'Enregistrer' : 'Ajouter'}</Button>{t.id && <ConfirmButton className="danger" name="intent" value="delete" formNoValidate message={'Supprimer ' + t.name + ' ? Les occurrences à venir seront retirées du planning.'}>Supprimer</ConfirmButton>}</div>
        </form>)}</div>}

        {section === 'settings' && <>
            <p>Ces règles concernent les prochaines générations. Les journées existantes et vos corrections sont conservées.</p>
            <form action={mutate} className="panel stack"><input type="hidden" name="kind" value="settings"/>
                <div className="grid"><label>Date de début<input type="date" name="startDate" defaultValue={config?.startDate || current} readOnly={config?.active} required/></label><label>Jours par bloc<input type="number" name="generationDays" min={1} max={365} defaultValue={config?.generationDays || 7} required/></label><label>Mode<select name="mode" defaultValue={config?.mode || 'RANDOM'}><option value="RANDOM">Équitable (recommandé)</option><option value="FIXED">Fixe</option></select></label><label>Fuseau horaire de la maison<input name="timezone" defaultValue={timezone} required/></label></div>
                <h2>Répartition de référence</h2><p>Utilisée par le mode fixe : chaque occurrence a un responsable habituel.</p>
                {tasks.filter(t => t.active).flatMap(t => occurrences.filter(o => o.taskId === t.id && o.position <= t.occurrencesPerDay).map(o => <label key={o.id}>{t.name} · {o.label}<select name={'fixed:' + o.id} defaultValue={references.find(r => r.occurrenceId === o.id)?.memberId || ''}><option value="">Choisir un membre</option>{activePeople.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>))}
                <Button type="submit">Enregistrer la configuration</Button></form>
            <form action={mutate} className="toolbar"><input type="hidden" name="kind" value="autoFixed"/><ConfirmButton className="secondary" message="Remplacer la répartition de référence par une répartition automatique équilibrée ?"><Wand2 size={16}/>Répartir automatiquement</ConfirmButton></form>
            {!config?.active && <form action={mutate} className="panel stack"><input type="hidden" name="kind" value="start"/><h2>Tout est prêt ?</h2><p>Enregistrez la configuration, puis générez le premier bloc.</p><Button type="submit">Démarrer le planning</Button></form>}
            {config?.active && <p className="success">Planning démarré · renouvellement automatique à la fin de chaque bloc.</p>}
        </>}

        {section === 'planning' && (!days.length ? <div className="panel">Aucun planning généré. <Link href="/admin/settings">Configurer le planning →</Link></div> : <>
            <div className="weeknav"><Link className="ghost" href={'?week=' + addDays(week, -7)} aria-label="Semaine précédente">‹</Link><div className="weeknav-title"><strong>{weekRange(week)}</strong></div><Link className="ghost" href={'?week=' + addDays(week, 7)} aria-label="Semaine suivante">›</Link>{week !== startOfWeek(current) && <Link className="ghost" href={'?week=' + current}>Cette semaine</Link>}
                <form action={mutate} className="toolbar"><input type="hidden" name="kind" value="shuffle"/><input type="hidden" name="from" value={weekDates[0]}/><input type="hidden" name="to" value={weekDates[6]}/><ConfirmButton className="ghost" message="Redistribuer équitablement les tâches non faites de cette semaine, jours passés exclus ?"><Shuffle size={15}/>Mélanger la semaine</ConfirmButton></form></div>
            <p>Changez le responsable directement dans la liste : l’enregistrement est immédiat.</p>
            <div className="admin-week">{weekDates.map(date => { const day = days.find(d => d.date === date); const list = day ? assignments.filter(a => a.dayId === day.id).sort((a, b) => a.taskName.localeCompare(b.taskName) || a.label.localeCompare(b.label)) : []; return <section className="admin-day" key={date}>
                <h3><span>{weekdayShort(date)} {dayMonth(date)}{date === current ? ' · aujourd’hui' : ''}</span>{day && date >= current && <form action={mutate}><input type="hidden" name="kind" value="shuffle"/><input type="hidden" name="from" value={date}/><input type="hidden" name="to" value={date}/><button className="ghost" title="Redistribuer cette journée" aria-label="Redistribuer cette journée"><Shuffle size={15}/></button></form>}</h3>
                {!day ? <p className="rest">Pas encore planifié.</p> : list.map(a => { const owner = people.find(p => p.id === a.memberId); return <div className="assign-row" key={a.id}><span>{a.taskName}<small>{a.label.startsWith('#') ? '' : a.label}{a.doneAt ? ' · fait' : ''}{a.offered ? ' · à reprendre' : ''}</small></span>
                    <form action={mutate}><input type="hidden" name="kind" value="assignment"/><input type="hidden" name="id" value={a.id}/><AutoSubmitSelect name="memberId" defaultValue={a.memberId} aria-label={'Responsable de ' + a.taskName + ' ' + a.label}>{!owner?.active && <option value={a.memberId} disabled>{owner?.name || 'Membre'} (désactivé)</option>}{activePeople.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}</AutoSubmitSelect></form></div>; })}</section>; })}</div>
        </>)}

        {section === 'journal' && await Journal()}
    </main>;

    async function Overview() {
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
        if (config?.mode === 'FIXED' && tasks.some(t => t.active) && occurrences.some(o => { const t = tasks.find(x => x.id === o.taskId); return t?.active && o.position <= t.occurrencesPerDay && !references.some(r => r.occurrenceId === o.id); }))
            alerts.push({ text: 'Mode fixe : certaines occurrences n’ont pas de responsable.', href: '/admin/settings' });
        if (!activePeople.length)
            alerts.push({ text: 'Aucun membre actif.', href: '/admin/members' });
        if (!tasks.some(t => t.active))
            alerts.push({ text: 'Aucune tâche active.', href: '/admin/tasks' });
        return <>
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
                    <p className="tiny">La resynchronisation applique les changements de tâches, de membres et d’absences aux jours à venir. Les tâches déjà faites ne sont jamais modifiées.</p></div>
            </section>
        </>;
    }

    async function Journal() {
        const rows = await recentActivity(100);
        return rows.length ? <section className="card journal">{rows.map(r => <div className="log" key={r.id}><time>{timeLabel(r.at, timezone)}</time><span className="log-kind">{KIND_LABEL[r.kind] ?? r.kind}</span><span>{r.message}</span></div>)}</section> : <div className="card empty small"><History size={26} strokeWidth={1.5}/><p>Aucune activité enregistrée pour l’instant.</p></div>;
    }
}
