import Link from 'next/link';
import { GraduationCap, ListChecks, Power, Star } from 'lucide-react';
import { SkillPicker } from '@/components/admin/skill-picker';
import { mutate } from '../actions';
import type { AdminData, Query } from '../_lib/data';
import { Detail, EmptyHint, Filters, PageHeader } from '../_lib/ui';
import { TaskForm } from '@/components/admin/task-form';
export function Tasks({ data, query }: {
    data: AdminData;
    query: Query;
}) {
    const { tasks, occurrences, current, days, assignments, activePeople, people, skillsOf } = data;
    const qualified = (taskId: string) => activePeople.filter(p => skillsOf.get(taskId)?.has(p.id)).length;
    const memberOptions = people.filter(p => p.active).map(p => ({ id: p.id, name: p.name }));
    const base = '/admin/tasks';
    const activeCount = tasks.filter(t => t.active).length;
    const filter = query.f === 'active' || query.f === 'inactive' ? query.f : 'all';
    const list = tasks.filter(t => filter === 'all' || (filter === 'active' ? t.active : !t.active)).sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
    const selected = query.edit ? tasks.find(t => t.id === query.edit) : undefined;
    const creating = !!query.new && !selected;
    const labelsOf = (taskId: string, count: number) => occurrences.filter(o => o.taskId === taskId && o.position <= count).sort((a, b) => a.position - b.position).map(o => o.label.startsWith('#') ? '' : o.label);
    const futureDayIds = new Set(days.filter(d => d.date >= current).map(d => d.id));
    const upcoming = (taskId: string) => { const ids = new Set(occurrences.filter(o => o.taskId === taskId).map(o => o.id)); return assignments.filter(a => futureDayIds.has(a.dayId) && ids.has(a.occurrenceId)).length; };
    const dailyPoints = tasks.filter(t => t.active).reduce((n, t) => n + t.weight * t.occurrencesPerDay, 0);
    return <>
        <PageHeader subtitle={`${activeCount} tâche${activeCount > 1 ? 's' : ''} active${activeCount > 1 ? 's' : ''} · ${dailyPoints} point${dailyPoints > 1 ? 's' : ''} à répartir chaque jour.`} action={{ href: base + '?new=1', label: 'Ajouter une tâche' }}/>
        <div className="md">
            <section className="md-list">
                <Filters base={base} current={filter} options={[['all', 'Toutes', tasks.length], ['active', 'Actives', activeCount], ['inactive', 'Inactives', tasks.length - activeCount]]}/>
                {list.length ? <ul className="items">{list.map(t => { const labels = labelsOf(t.id, t.occurrencesPerDay).filter(Boolean); return <li key={t.id}><Link className={'item' + (selected?.id === t.id ? ' is-selected' : '') + (t.active ? '' : ' is-off')} href={`${base}?edit=${t.id}${filter === 'all' ? '' : '&f=' + filter}`}>
                    <span className="item-icon"><ListChecks size={20}/></span>
                    <span className="item-main"><strong>{t.name}</strong><span className="item-meta">{t.active ? <span className="tag ok">Active</span> : <span className="tag off">Inactive</span>}<span className="tag">{t.occurrencesPerDay}× par jour{labels.length ? ` · ${labels.join(', ')}` : ''}</span>{t.active && (qualified(t.id) ? <span className="tag"><GraduationCap size={11}/>{qualified(t.id)} personne{qualified(t.id) > 1 ? 's' : ''}</span> : <span className="tag warn"><GraduationCap size={11}/>Personne ne sait la faire</span>)}</span></span>
                    <span className="item-side"><span className="stars">{Array.from({ length: t.weight }, (_, i) => <Star key={i} size={12} fill="currentColor" strokeWidth={0}/>)}</span><small>{upcoming(t.id)} à venir</small></span></Link></li>; })}</ul> : <EmptyHint icon={<ListChecks size={30} strokeWidth={1.5}/>} title="Aucune tâche ici" text={tasks.length ? 'Aucune tâche ne correspond à ce filtre.' : 'Ajoutez les tâches du quotidien : vaisselle, poubelles, cuisine…'}/>}
            </section>
            {(selected || creating) && <Detail title={selected ? selected.name : 'Nouvelle tâche'} subtitle={selected ? 'Modifier la tâche' : 'Choisissez un modèle ou partez de zéro.'} closeHref={base + (filter === 'all' ? '' : '?f=' + filter)}>
                <TaskForm key={selected?.id ?? 'new'} action={mutate} task={{ id: selected?.id ?? '', name: selected?.name ?? '', weight: selected?.weight ?? 2, labels: selected ? labelsOf(selected.id, selected.occurrencesPerDay) : [''], active: selected?.active ?? true }}>
                    <SkillPicker key={'k' + (selected?.id ?? 'new')} legend="Qui sait la faire ?" name="knownBy" options={memberOptions} initial={selected ? activePeople.filter(p => skillsOf.get(selected.id)?.has(p.id)).map(p => p.id) : activePeople.map(p => p.id)}/>
                </TaskForm>
                {selected && <><div className="divider"/><form action={mutate}><input type="hidden" name="kind" value="toggleActive"/><input type="hidden" name="target" value="task"/><input type="hidden" name="id" value={selected.id}/><button className="pill wide" type="submit"><Power size={15}/>{selected.active ? 'Mettre en pause (occurrences à venir retirées)' : 'Réactiver cette tâche'}</button></form></>}
            </Detail>}
        </div>
    </>;
}
