import { and, asc, eq, gte, inArray } from 'drizzle-orm';
import { database } from '@/db';
import * as s from '@/db/schema';
import { today } from '@/lib/dates';
import { absentOn, availableOn, distribute, recentLoad, type Tx } from '@/services/fairness';
export type SyncResult = { added: number; removed: number; moved: number };
// Remet le planning futur en cohérence avec la configuration actuelle :
//  - retire les tâches supprimées / désactivées / dont l'occurrence n'existe plus,
//  - ajoute les occurrences manquantes (nouvelle tâche, occurrences en plus),
//  - redistribue ce qui appartient à un membre désactivé ou absent ce jour-là,
//  - rafraîchit les libellés. Les tâches déjà faites ne sont jamais touchées.
export async function syncFutureTx(tx: Tx): Promise<SyncResult> {
    const result: SyncResult = { added: 0, removed: 0, moved: 0 };
    const config = await tx.select().from(s.configs).get();
    if (!config?.active)
        return result;
    const house = await tx.select().from(s.houses).get();
    const current = today(house?.timezone || 'Africa/Johannesburg');
    const people = await tx.select().from(s.members).where(eq(s.members.active, true));
    const tasks = await tx.select().from(s.tasks);
    const occurrences = await tx.select().from(s.occurrences);
    const taskById = new Map(tasks.map(t => [t.id, t]));
    const slots = new Map<string, {
        id: string;
        taskName: string;
        label: string;
        weight: number;
    }>();
    for (const o of occurrences) {
        const t = taskById.get(o.taskId);
        if (t?.active && o.position <= t.occurrencesPerDay)
            slots.set(o.id, { id: o.id, taskName: t.name, label: o.label, weight: t.weight });
    }
    const weightOf = (occurrenceId: string) => slots.get(occurrenceId)?.weight ?? taskById.get(occurrences.find(o => o.id === occurrenceId)?.taskId ?? '')?.weight ?? 1;
    const days = await tx.select().from(s.days).where(gte(s.days.date, current)).orderBy(asc(s.days.date));
    if (!days.length)
        return result;
    const absences = await tx.select().from(s.absences);
    const owner = new Map((await tx.select().from(s.fixed)).map(r => [r.occurrenceId, r.memberId]));
    const rows = await tx.select().from(s.assignments).where(inArray(s.assignments.dayId, days.map(d => d.id)));
    const load = await recentLoad(tx, current);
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
        const away = absentOn(absences, day.date);
        const activeIds = new Set(people.map(p => p.id));
        const movable = list.filter(a => !a.doneAt && slots.has(a.occurrenceId) && (!activeIds.has(a.memberId) || (away.has(a.memberId) && !candidates.includes(a.memberId))));
        for (const a of list)
            if (!movable.includes(a))
                load.set(a.memberId, (load.get(a.memberId) ?? 0) + weightOf(a.occurrenceId));
        const missing = [...slots.values()].filter(slot => !list.some(a => a.occurrenceId === slot.id));
        if (!candidates.length || (!movable.length && !missing.length))
            continue;
        const picks = distribute([...movable.map(a => ({ id: a.occurrenceId, weight: weightOf(a.occurrenceId) })), ...missing.map(m => ({ id: m.id, weight: m.weight }))], candidates, load, config.mode === 'FIXED' ? owner : undefined);
        const pickOf = new Map(picks.map(p => [p.slotId, p.memberId]));
        for (const a of movable) {
            await tx.update(s.assignments).set({ memberId: pickOf.get(a.occurrenceId)!, offered: false, updatedAt: timestamp }).where(and(eq(s.assignments.id, a.id), eq(s.assignments.dayId, day.id)));
            result.moved++;
        }
        if (missing.length) {
            await tx.insert(s.assignments).values(missing.map(m => ({ id: crypto.randomUUID(), dayId: day.id, occurrenceId: m.id, memberId: pickOf.get(m.id)!, taskName: m.taskName, label: m.label, createdAt: timestamp, updatedAt: timestamp })));
            result.added += missing.length;
        }
    }
    return result;
}
export async function syncFuture() { return database().transaction(tx => syncFutureTx(tx)); }
