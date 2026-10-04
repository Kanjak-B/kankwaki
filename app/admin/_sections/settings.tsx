import { CalendarPlus, CircleCheck, Circle, Play, Scale, UserCheck, Wand2 } from 'lucide-react';
import { mutate } from '../actions';
import type { AdminData } from '../_lib/data';
import { PageHeader } from '../_lib/ui';
import { ConfirmButton } from '@/components/confirm-button';
import { BlockLength } from '@/components/admin/block-length';
import { diffDays } from '@/lib/dates';
const zones = (current: string) => { try {
    const all = (Intl as unknown as {
        supportedValuesOf(key: string): string[];
    }).supportedValuesOf('timeZone');
    return all.includes(current) ? all : [current, ...all];
}
catch {
    return [current];
} };
export function Settings({ data }: {
    data: AdminData;
}) {
    const { activePeople, tasks, occurrences, config, references, days, timezone, current } = data;
    const activeTasks = tasks.filter(t => t.active);
    const slots = activeTasks.flatMap(t => occurrences.filter(o => o.taskId === t.id && o.position <= t.occurrencesPerDay).sort((a, b) => a.position - b.position).map(o => ({ ...o, taskName: t.name })));
    const mode = config?.mode ?? 'RANDOM';
    const missingOwner = slots.filter(o => !references.some(r => r.occurrenceId === o.id && activePeople.some(p => p.id === r.memberId))).length;
    const lastDay = days.at(-1)?.date, remaining = lastDay ? diffDays(current, lastDay) : -1;
    const checks = [
        { ok: activePeople.length > 0, label: 'Au moins un membre actif', detail: `${activePeople.length} actif${activePeople.length > 1 ? 's' : ''}`, href: '/admin/members' },
        { ok: slots.length > 0, label: 'Au moins une tâche active', detail: `${activeTasks.length} tâche${activeTasks.length > 1 ? 's' : ''}, ${slots.length} par jour`, href: '/admin/tasks' },
        { ok: !!config, label: 'Règles enregistrées', detail: config ? 'Fait' : 'Remplissez le formulaire ci-dessous', href: '#regles' },
        ...(mode === 'FIXED' ? [{ ok: missingOwner === 0, label: 'Un responsable par occurrence (mode fixe)', detail: missingOwner ? `${missingOwner} sans responsable` : 'Complet', href: '#reference' }] : []),
    ];
    const ready = checks.every(c => c.ok);
    return <>
        <PageHeader subtitle="Réglez le fonctionnement du planning. Les journées déjà générées et vos corrections ne sont jamais écrasées."/>
        <section className={'card status ' + (config?.active ? 'is-live' : '')}>
            <div className="status-head"><div><h2>{config?.active ? 'Planning en cours' : 'Lancement du planning'}</h2><p>{config?.active ? (remaining < 0 ? 'Le planning est terminé : prolongez-le.' : `Généré jusqu’au ${lastDay} · encore ${remaining} jour${remaining > 1 ? 's' : ''}. Il se renouvelle tout seul à la fin de chaque bloc.`) : 'Vérifiez les points ci-dessous, puis démarrez.'}</p></div>
                {config?.active ? <form action={mutate}><input type="hidden" name="kind" value="extend"/><ConfirmButton className="pill pill-solid" message="Ajouter immédiatement un bloc de jours au planning ?"><CalendarPlus size={15}/>Prolonger maintenant</ConfirmButton></form> : <form action={mutate}><input type="hidden" name="kind" value="start"/><button type="submit" disabled={!ready || !config}><Play size={16}/>Démarrer le planning</button></form>}</div>
            {!config?.active && <ul className="checklist">{checks.map(c => <li key={c.label} className={c.ok ? 'ok' : ''}>{c.ok ? <CircleCheck size={18}/> : <Circle size={18}/>}<span>{c.label}</span><small>{c.detail}</small>{!c.ok && <a href={c.href}>Corriger ›</a>}</li>)}</ul>}
        </section>

        <form action={mutate} className="settings-form" id="regles"><input type="hidden" name="kind" value="settings"/>
            <section className="card stack">
                <div className="section-title-row"><h2>1 · Comment répartir les tâches ?</h2></div>
                <div className="option-cards" role="radiogroup">
                    <label className="option"><input type="radio" name="mode" value="RANDOM" defaultChecked={mode === 'RANDOM'}/><span className="option-body"><Scale size={22}/><strong>Équitable</strong><small>Kankwaki répartit chaque jour selon la difficulté, la charge récente et les absences. Recommandé.</small></span></label>
                    <label className="option"><input type="radio" name="mode" value="FIXED" defaultChecked={mode === 'FIXED'}/><span className="option-body"><UserCheck size={22}/><strong>Fixe</strong><small>Chaque occurrence a un responsable habituel, défini plus bas. Pratique pour des rôles stables.</small></span></label>
                </div>
            </section>
            <section className="card stack">
                <div className="section-title-row"><h2>2 · Rythme</h2></div>
                <div className="grid-2">
                    <div className="field"><label htmlFor="startDate">Premier jour du planning</label><input id="startDate" type="date" name="startDate" defaultValue={config?.startDate || current} readOnly={config?.active} required/>{config?.active && <p className="hint">Verrouillé : le planning est déjà démarré.</p>}</div>
                    <div className="field"><label htmlFor="timezone">Fuseau horaire de la maison</label><select id="timezone" name="timezone" defaultValue={timezone}>{zones(timezone).map(z => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}</select><p className="hint">Détermine ce qu’est « aujourd’hui » et l’heure du renouvellement.</p></div>
                </div>
                <BlockLength defaultValue={config?.generationDays || 7}/>
            </section>
            <details className="card reference" id="reference" open={mode === 'FIXED'}>
                <summary><h2>3 · Responsables habituels <small>(mode fixe)</small></h2></summary>
                {slots.length ? <div className="matrix">{slots.map(o => <div className="matrix-row" key={o.id}><span><strong>{o.taskName}</strong>{!o.label.startsWith('#') && <small>{o.label}</small>}</span><select name={'fixed:' + o.id} defaultValue={references.find(r => r.occurrenceId === o.id)?.memberId || ''} aria-label={`Responsable de ${o.taskName} ${o.label}`}><option value="">Choisir un membre</option>{activePeople.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>)}</div> : <p className="rest">Ajoutez d’abord des tâches actives.</p>}
            </details>
            <div className="savebar"><span>Les changements s’appliquent aux prochaines générations.</span><button type="submit">Enregistrer les règles</button></div>
        </form>
        {slots.length > 0 && activePeople.length > 0 && <form action={mutate} className="toolbar"><input type="hidden" name="kind" value="autoFixed"/><ConfirmButton className="pill" message="Remplacer les responsables habituels par une répartition automatique équilibrée ? Elle est enregistrée immédiatement."><Wand2 size={15}/>Remplir les responsables automatiquement</ConfirmButton></form>}
    </>;
}
