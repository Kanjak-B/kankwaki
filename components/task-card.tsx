import { Avatar } from '@/components/ui-bits';
import { ActionButton, DoneToggle } from '@/components/action-buttons';
import { offerTask, takeTask, toggleDone } from '@/app/member/actions';
import type { Entry } from '@/services/stats';
export type Person = { id: string; name: string; emoji: string | null; color: number };
export function TaskCard({ entry, owner, mineId, current }: {
    entry: Entry;
    owner?: Person;
    mineId?: string;
    current: string;
}) {
    const mine = entry.memberId === mineId, started = entry.date <= current, upcoming = entry.date >= current;
    const cls = ['task', entry.done && 'is-done', entry.offered && 'is-offered', mine && 'is-mine', 'm' + (owner?.color ?? 0)].filter(Boolean).join(' ');
    return <article className={cls}>
        {mine && started ? <DoneToggle done={entry.done} label={(entry.done ? 'Décocher ' : 'Marquer comme fait : ') + entry.taskName} run={toggleDone.bind(null, entry.id)}/> : <span className="check-static" aria-hidden="true">{entry.done ? '✓' : ''}</span>}
        <div className="task-body">
            <h3>{entry.taskName}</h3>
            <p>{!entry.label.startsWith('#') && <span className="chip-soft">{entry.label}</span>}<span className="pts">{'★'.repeat(Math.min(entry.weight, 5))}<i>{entry.weight} pt{entry.weight > 1 ? 's' : ''}</i></span>{entry.offered && <span className="chip-warn">À reprendre</span>}</p>
        </div>
        <div className="task-side">
            {owner && !mine && <span className="who"><Avatar name={owner.name} emoji={owner.emoji} color={owner.color} size="sm"/>{owner.name}</span>}
            {mine && !entry.done && upcoming && <ActionButton run={offerTask.bind(null, entry.id)}>{entry.offered ? 'Annuler' : 'Passer la main'}</ActionButton>}
            {!mine && entry.offered && mineId && !entry.done && upcoming && <ActionButton className="pill pill-solid" run={takeTask.bind(null, entry.id)}>Prendre</ActionButton>}
        </div>
    </article>;
}
