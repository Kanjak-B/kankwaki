import { Check, Hand, Star } from 'lucide-react';
import { Avatar } from '@/components/ui-bits';
import { ActionButton, DoneToggle } from '@/components/action-buttons';
import { offerTask, takeTask, toggleDone } from '@/app/member/actions';
import type { Entry } from '@/services/stats';
export type Person = { id: string; name: string; icon: string | null; color: number };
export function TaskCard({ entry, owner, mineId, current, knows = true }: {
    entry: Entry;
    owner?: Person;
    mineId?: string;
    current: string;
    /** Le membre connecté sait-il faire cette tâche ? (pour la reprise) */
    knows?: boolean;
}) {
    const mine = entry.memberId === mineId, started = entry.date <= current, upcoming = entry.date >= current;
    const cls = ['task', entry.done && 'is-done', entry.offered && 'is-offered', mine && 'is-mine', 'm' + (owner?.color ?? 0)].filter(Boolean).join(' ');
    return <article className={cls}>
        {mine && started ? <DoneToggle done={entry.done} label={(entry.done ? 'Décocher ' : 'Marquer comme fait : ') + entry.taskName} run={toggleDone.bind(null, entry.id)}/> : <span className="check-static" aria-hidden="true">{entry.done && <Check size={18} strokeWidth={3}/>}</span>}
        <div className="task-body">
            <h3>{entry.taskName}</h3>
            <p>{!entry.label.startsWith('#') && <span className="chip-soft">{entry.label}</span>}<span className="pts" title={`${entry.weight} point${entry.weight > 1 ? 's' : ''}`}>{Array.from({ length: Math.min(entry.weight, 5) }, (_, i) => <Star key={i} size={11} fill="currentColor" strokeWidth={0}/>)}<i>{entry.weight} pt{entry.weight > 1 ? 's' : ''}</i></span>{entry.offered && <span className="chip-warn"><Hand size={12}/>À reprendre</span>}</p>
        </div>
        <div className="task-side">
            {owner && !mine && <span className="who"><Avatar name={owner.name} icon={owner.icon} color={owner.color} size="sm"/>{owner.name}</span>}
            {mine && !entry.done && upcoming && <ActionButton run={offerTask.bind(null, entry.id)}>{entry.offered ? 'Annuler' : 'Passer la main'}</ActionButton>}
            {!mine && entry.offered && mineId && !entry.done && upcoming && !knows && <span className="hint-inline" title="Cette tâche ne fait pas partie de vos compétences">Hors compétences</span>}
            {!mine && entry.offered && mineId && !entry.done && upcoming && knows && <ActionButton className="pill pill-solid" run={takeTask.bind(null, entry.id)}>Prendre</ActionButton>}
        </div>
    </article>;
}
