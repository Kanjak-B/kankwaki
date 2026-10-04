import { and, asc, eq, gte, inArray } from 'drizzle-orm';
import { database } from '@/db';
import * as s from '@/db/schema';
import { addDays, today } from '@/lib/dates';
import { availableOn, distributeWithFallback, eligibleFor, recentLoad, skillMap, taskHistory, type Tx } from '@/services/fairness';
export type SyncResult = {
    added: number;
    removed: number;
    moved: number;
    /** Créneaux que personne de qualifié ne peut prendre : laissés en l'état. */
    unplaced: number;
};
// Remet le planning futur en cohérence avec la configuration actuelle :
//  - retire les tâches supprimées / désactivées / dont l'occurrence n'existe plus,
//  - ajoute les occurrences manquantes (nouvelle tâche, occurrences en plus),
//  - redistribue ce qui appartient à un membre désactivé, absent ce jour-là ou qui ne sait pas faire la tâche,
//  - rafraîchit les libellés. Les tâches déjà faites ne sont jamais touchées.
export async function syncFutureTx(tx: Tx): Promise<SyncResult> {
    const result: SyncResult = { added: 0, removed: 0, moved: 0, unplaced: 0 };
    const config = await tx.select().from(s.configs).get();
    if (!config?.active)
        return result;
    const house = await tx.select().from(s.houses).get();
    const current = today(house?.timezone || 'Africa/Johannesburg');
    const people = await tx.select().from(s.members).where(eq(s.members.active, true));
    const activeIds = people.map(p => p.id);
    const tasks = await tx.select().from(s.tasks);
    const occurrences = await tx.select().from(s.occurrences);
    const skills = await skillMap(tx);
    const taskById = new Map(tasks.map(t => [t.id, t]));
    const taskOfOccurrence = new Map(occurrences.map(o => [o.id, o.taskId]));
    const slots = new Map<string, {
        id: string;
        taskId: string;
        taskName: string;
        label: string;
        weight: number;
    }>();
    for (const o of occurrences) {
        const t = taskById.get(o.taskId);
        if (t?.active && o.position <= t.occurrencesPerDay)
            slots.set(o.id, { id: o.id, taskId: t.id, taskName: t.name, label: o.label, weight: t.weight });
    }
    const weightOf = (occurrenceId: string) => slots.get(occurrenceId)?.weight ?? taskById.get(taskOfOccurrence.get(occurrenceId) ?? '')?.weight ?? 1;
    const days = await tx.select().from(s.days).where(gte(s.days.date, current)).orderBy(asc(s.days.date));
    if (!days.length)
        return result;
    const absences = await tx.select().from(s.absences);
    const owner = new Map((await tx.select().from(s.fixed)).map(r => [r.occurrenceId, r.memberId]));
    const rows = await tx.select().from(s.assignments).where(inArray(s.assignments.dayId, days.map(d => d.id)));
    const load = await recentLoad(tx, current);
    let yesterday = await taskHistory(tx, addDays(current, -1));
    const timestamp = new Date().toISOString();
    for (const day of days) {
        let list = rows.filter(a => a.dayId === day.id);
        const stale = list.filter(a => !slots.has(a.occurrenceId) && !a.doneAt);
        if (stale.length) {
            await tx.delete(s.assignments).where(inArray(s.assignments.id, stale.map(a => a.id)));
            result.removed += stale.length;
            list = list.filter(a => !stale.includes(a));
        }
        for (const a of list) {
            const slot = slots.get(a.occurrenceId);
            if (slot && !a.doneAt && (a.taskName !== slot.taskName || a.label !== slot.label))
                await tx.update(s.assignments).set({ taskName: slot.taskName, label: slot.label, updatedAt: timestamp }).where(eq(s.assignments.id, a.id));
        }
        const candidates = availableOn(people, absences, day.date);
        const canDo = (a: {
            occurrenceId: string;
            memberId: string;
        }) => !!skills.get(taskOfOccurrence.get(a.occurrenceId) ?? '')?.has(a.memberId);
        const movable = list.filter(a => !a.doneAt && slots.has(a.occurrenceId) && (!candidates.includes(a.memberId) || !canDo(a)));
        const kept = list.filter(a => !movable.includes(a));
        for (const a of kept)
            load.set(a.memberId, (load.get(a.memberId) ?? 0) + weightOf(a.occurrenceId));
        const missing = [...slots.values()].filter(slot => !list.some(a => a.occurrenceId === slot.id));
        const toPlace = [...movable.map(a => ({ id: a.occurrenceId, weight: weightOf(a.occurrenceId) })), ...missing.map(m => ({ id: m.id, weight: m.weight }))];
        const picked = new Map<string, string>();
        if (toPlace.length && activeIds.length) {
            const inputs = toPlace.map(sl => { const taskId = taskOfOccurrence.get(sl.id)!; return { ...sl, taskId, eligible: [...(skills.get(taskId) ?? [])].filter(id => activeIds.includes(id)) }; });
            const { picks, unplaced } = distributeWithFallback(inputs, candidates, activeIds, load, { owner: config.mode === 'FIXED' ? owner : undefined, yesterday });
            result.unplaced += unplaced.length;
            for (const p of picks)
                picked.set(p.slotId, p.memberId);
        }
        for (const a of movable) {
            const to = picked.get(a.occurrenceId);
            if (!to || to === a.memberId) {
                if (!to)
                    load.set(a.memberId, (load.get(a.memberId) ?? 0) + weightOf(a.occurrenceId));
                continue;
            }
            await tx.update(s.assignments).set({ memberId: to, offered: false, updatedAt: timestamp }).where(and(eq(s.assignments.id, a.id), eq(s.assignments.dayId, day.id)));
            result.moved++;
        }
        const created = missing.filter(m => picked.has(m.id));
        if (created.length) {
            await tx.insert(s.assignments).values(created.map(m => ({ id: crypto.randomUUID(), dayId: day.id, occurrenceId: m.id, memberId: picked.get(m.id)!, taskName: m.taskName, label: m.label, createdAt: timestamp, updatedAt: timestamp })));
            result.added += created.length;
        }
        // Mémoire de la veille pour la rotation du lendemain.
        yesterday = new Map();
        const finalOwners = [...kept.map(a => ({ taskId: taskOfOccurrence.get(a.occurrenceId)!, memberId: a.memberId })), ...movable.map(a => ({ taskId: taskOfOccurrence.get(a.occurrenceId)!, memberId: picked.get(a.occurrenceId) ?? a.memberId })), ...created.map(m => ({ taskId: m.taskId, memberId: picked.get(m.id)! }))];
        for (const f of finalOwners)
            yesterday.set(f.taskId, new Set([...(yesterday.get(f.taskId) ?? []), f.memberId]));
    }
    return result;
}
export async function syncFuture() { return database().transaction(tx => syncFutureTx(tx)); }
// Garde-fou : après avoir retiré un membre, aucune tâche à venir ne doit lui rester (personne d'autre qualifié).
export async function assertNoStranded(tx: Tx, memberId: string) {
    const house = await tx.select().from(s.houses).get();
    const current = today(house?.timezone || 'Africa/Johannesburg');
    const left = await tx.select({ taskName: s.assignments.taskName, doneAt: s.assignments.doneAt }).from(s.assignments).innerJoin(s.days, eq(s.days.id, s.assignments.dayId)).where(and(eq(s.assignments.memberId, memberId), gte(s.days.date, current)));
    const stuck = left.filter(a => !a.doneAt);
    if (stuck.length)
        throw new Error(`Personne d’autre ne sait faire « ${[...new Set(stuck.map(a => a.taskName))].join(' », « ')} » : donnez cette compétence à un autre membre d’abord.`);
}
// Chaque tâche active doit pouvoir être faite par au moins un membre actif.
export async function assertCoverage(tx: Tx) {
    const [tasks, people] = await Promise.all([tx.select().from(s.tasks).where(eq(s.tasks.active, true)), tx.select({ id: s.members.id }).from(s.members).where(eq(s.members.active, true))]);
    if (!people.length)
        return;
    const skills = await skillMap(tx);
    for (const task of tasks)
        if (!eligibleFor(skills, task.id, people.map(p => p.id)).length)
            throw new Error(`Personne ne sait faire « ${task.name} » : indiquez au moins un membre qui peut la réaliser.`);
}
