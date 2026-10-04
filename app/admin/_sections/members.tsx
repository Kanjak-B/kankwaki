import Link from 'next/link';
import { Power, UserPlus, KeyRound, Plane, Trash2, GraduationCap } from 'lucide-react';
import { SkillPicker } from '@/components/admin/skill-picker';
import { mutate } from '../actions';
import type { AdminData, Query } from '../_lib/data';
import { Detail, EmptyHint, Filters, PageHeader } from '../_lib/ui';
import { Avatar } from '@/components/ui-bits';
import { IconPicker } from '@/components/icon-picker';
import { ConfirmButton } from '@/components/confirm-button';
import { PinField } from '@/components/admin/pin-field';
import { addDays, dayMonth, startOfWeek } from '@/lib/dates';
export function Members({ data, query }: {
    data: AdminData;
    query: Query;
}) {
    const { people, activePeople, colorOf, assignments, days, absences, current, weightOfOccurrence, tasks, skillsOf } = data;
    const knownCount = (memberId: string) => tasks.filter(t => t.active && skillsOf.get(t.id)?.has(memberId)).length;
    const activeTasks = tasks.filter(t => t.active);
    const skillOptions = [...tasks].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name)).map(t => ({ id: t.id, name: t.name, weight: t.weight, off: !t.active, hint: t.active ? '' : ' · inactive' }));
    const base = '/admin/members';
    const filter = query.f === 'active' || query.f === 'inactive' ? query.f : 'all';
    const list = people.filter(p => filter === 'all' || (filter === 'active' ? p.active : !p.active));
    const selected = query.edit ? people.find(p => p.id === query.edit) : undefined;
    const creating = !!query.new && !selected;
    const monday = startOfWeek(current);
    const weekDayIds = new Set(days.filter(d => d.date >= monday && d.date <= addDays(monday, 6)).map(d => d.id));
    const stats = (id: string) => { const mine = assignments.filter(a => weekDayIds.has(a.dayId) && a.memberId === id); return { count: mine.length, points: mine.reduce((n, a) => n + (weightOfOccurrence.get(a.occurrenceId) ?? 1), 0) }; };
    const upcomingAbsences = absences.filter(a => a.endDate >= current).sort((a, b) => a.startDate.localeCompare(b.startDate));
    return <>
        <PageHeader subtitle={`${activePeople.length} membre${activePeople.length > 1 ? 's' : ''} actif${activePeople.length > 1 ? 's' : ''} sur ${people.length}. Cliquez sur une personne pour la modifier.`} action={{ href: base + '?new=1', label: 'Ajouter un membre' }}/>
        <div className="md">
            <section className="md-list">
                <Filters base={base} current={filter} options={[['all', 'Tous', people.length], ['active', 'Actifs', activePeople.length], ['inactive', 'Inactifs', people.length - activePeople.length]]}/>
                {list.length ? <ul className="items">{list.map(p => { const st = stats(p.id); const away = absences.some(a => a.memberId === p.id && a.startDate <= current && current <= a.endDate); return <li key={p.id}><Link className={'item' + (selected?.id === p.id ? ' is-selected' : '') + (p.active ? '' : ' is-off')} href={`${base}?edit=${p.id}${filter === 'all' ? '' : '&f=' + filter}`}>
                    <Avatar name={p.name} icon={p.icon} color={colorOf[p.id]} size="md"/>
                    <span className="item-main"><strong>{p.name}{p.username && <em className="handle">@{p.username}</em>}</strong><span className="item-meta">{p.active ? <span className="tag ok">Actif</span> : <span className="tag off">Inactif</span>}{p.pinHash ? <span className="tag"><KeyRound size={11}/>Code défini</span> : p.active && <span className="tag warn"><KeyRound size={11}/>Sans code</span>}{away && <span className="tag warn"><Plane size={11}/>Absent</span>}{p.active && (knownCount(p.id) ? <span className="tag"><GraduationCap size={11}/>{knownCount(p.id)}/{activeTasks.length} tâche{activeTasks.length > 1 ? 's' : ''}</span> : activeTasks.length > 0 && <span className="tag warn"><GraduationCap size={11}/>Aucune compétence</span>)}</span></span>
                    <span className="item-side"><strong>{st.count}</strong><small>tâche{st.count > 1 ? 's' : ''} · {st.points} pt</small></span></Link></li>; })}</ul> : <EmptyHint icon={<UserPlus size={30} strokeWidth={1.5}/>} title="Aucun membre ici" text={people.length ? 'Aucun membre ne correspond à ce filtre.' : 'Ajoutez les personnes qui vivent dans la maison pour commencer.'}/>}
                {upcomingAbsences.length > 0 && <div className="card mini-list"><h3><Plane size={16}/>Absences à venir</h3>{upcomingAbsences.map(a => { const who = people.find(p => p.id === a.memberId); return <div className="absence" key={a.id}><span>{who?.name} · {dayMonth(a.startDate)}{a.endDate !== a.startDate && ` → ${dayMonth(a.endDate)}`}</span><form action={mutate}><input type="hidden" name="kind" value="deleteAbsence"/><input type="hidden" name="id" value={a.id}/><button className="icon-btn" aria-label="Supprimer l’absence" formNoValidate><Trash2 size={15}/></button></form></div>; })}</div>}
            </section>
            {(selected || creating) && <Detail title={selected ? selected.name : 'Nouveau membre'} subtitle={selected ? 'Modifier le profil' : 'Il pourra ensuite recevoir un code pour son espace perso.'} closeHref={base + (filter === 'all' ? '' : '?f=' + filter)}>
                <form action={mutate} className="stack"><input type="hidden" name="kind" value="member"/><input type="hidden" name="id" value={selected?.id ?? ''}/>
                    <div className="field"><label htmlFor="member-name">Prénom</label><input id="member-name" name="name" defaultValue={selected?.name ?? ''} maxLength={100} placeholder="Ex. Alice" required autoFocus={creating}/></div>
                    <div className="field"><label htmlFor="member-username">Identifiant de connexion</label><div className="input-prefix"><span>@</span><input id="member-username" name="username" defaultValue={selected?.username ?? ''} maxLength={30} pattern="[a-z0-9][a-z0-9._\-]{2,29}" placeholder="généré à partir du prénom" autoCapitalize="none" autoComplete="off"/></div><p className="hint">Le membre se connecte avec cet identifiant et son code, et peut le modifier depuis son espace.</p></div>
                    <IconPicker value={selected?.icon}/>
                    <SkillPicker key={selected?.id ?? 'new'} legend="Ce qu’il sait faire" name="skill" options={skillOptions} initial={selected ? tasks.filter(t => skillsOf.get(t.id)?.has(selected.id)).map(t => t.id) : activeTasks.map(t => t.id)}/>
                    <p className="hint">Il ne recevra et ne pourra reprendre que les tâches cochées.</p>
                    <PinField hasPin={!!selected?.pinHash}/>
                    {selected?.pinHash && <label className="check"><input type="checkbox" name="clearPin"/> Supprimer le code actuel</label>}
                    <label className="switch"><input type="checkbox" name="active" defaultChecked={selected?.active ?? true}/><span className="track"/> Membre actif</label>
                    <div className="row-actions"><button type="submit">{selected ? 'Enregistrer' : 'Ajouter le membre'}</button>{selected && <ConfirmButton className="danger" name="intent" value="delete" formNoValidate message={`Supprimer ${selected.name} ? Ses tâches à venir seront redistribuées.`}>Supprimer</ConfirmButton>}</div>
                </form>
                {selected && <>
                    <div className="divider"/>
                    <form action={mutate}><input type="hidden" name="kind" value="toggleActive"/><input type="hidden" name="target" value="member"/><input type="hidden" name="id" value={selected.id}/>
                        <button className="pill wide" type="submit"><Power size={15}/>{selected.active ? 'Mettre en pause (tâches à venir redistribuées)' : 'Réactiver ce membre'}</button></form>
                    <div className="divider"/>
                    <h3 className="detail-title"><Plane size={16}/>Déclarer une absence</h3>
                    <form action={mutate} className="stack"><input type="hidden" name="kind" value="absence"/><input type="hidden" name="memberId" value={selected.id}/>
                        <div className="inline-form"><div className="field"><label htmlFor="abs-from">Du</label><input id="abs-from" type="date" name="from" defaultValue={current} required/></div><div className="field"><label htmlFor="abs-to">Au</label><input id="abs-to" type="date" name="to" defaultValue={current} required/></div></div>
                        <button className="pill wide" type="submit">Déclarer et redistribuer</button><p className="hint">Les tâches non faites sur la période sont redistribuées équitablement aux autres.</p></form>
                </>}
            </Detail>}
        </div>
    </>;
}
