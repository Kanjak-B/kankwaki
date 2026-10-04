import { randomInt } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { database } from '@/db';
import * as s from '@/db/schema';
import { addDays } from '@/lib/dates';
export const LOAD_WINDOW_DAYS = 28;
export function shuffle<T>(list: T[]) { const copy = [...list]; for (let i = copy.length - 1; i > 0; i--) { const j = randomInt(i + 1); [copy[i], copy[j]] = [copy[j], copy[i]]; } return copy; }
export type Slot = { id: string; weight: number };
// Donne chaque créneau (les plus lourds d'abord) au candidat le moins chargé ; `load` est mis à jour.
// Un propriétaire de référence (mode fixe) est respecté tant qu'il est candidat.
export function distribute(slots: Slot[], candidates: string[], load: Map<string, number>, owner?: Map<string, string>) {
    const order = shuffle(candidates);
    for (const id of order)
        if (!load.has(id))
            load.set(id, 0);
    const picks: { slotId: string; memberId: string }[] = [];
    for (const slot of shuffle(slots).sort((a, b) => b.weight - a.weight)) {
        const fixedOwner = owner?.get(slot.id);
        let chosen = fixedOwner && candidates.includes(fixedOwner) ? fixedOwner : undefined;
        if (!chosen)
            for (const id of order)
                if (chosen === undefined || load.get(id)! < load.get(chosen)!)
                    chosen = id;
        load.set(chosen!, load.get(chosen!)! + slot.weight);
        picks.push({ slotId: slot.id, memberId: chosen! });
    }
    return picks;
}
export type Tx = Parameters<Parameters<ReturnType<typeof database>['transaction']>[0]>[0];
// Charge de travail (somme des poids) de chaque membre sur les 28 jours précédant `before`.
export async function recentLoad(tx: Tx, before: string, ignore: Set<string> = new Set()) {
    const since = addDays(before, -LOAD_WINDOW_DAYS);
    const rows = await tx.select({ id: s.assignments.id, memberId: s.assignments.memberId, weight: s.tasks.weight, date: s.days.date })
        .from(s.assignments)
        .innerJoin(s.days, eq(s.days.id, s.assignments.dayId))
        .innerJoin(s.occurrences, eq(s.occurrences.id, s.assignments.occurrenceId))
        .innerJoin(s.tasks, eq(s.tasks.id, s.occurrences.taskId));
    const load = new Map<string, number>();
    for (const r of rows)
        if (r.date >= since && r.date < before && !ignore.has(r.id))
            load.set(r.memberId, (load.get(r.memberId) ?? 0) + r.weight);
    return load;
}
export function absentOn(absences: { memberId: string; startDate: string; endDate: string }[], date: string) {
    return new Set(absences.filter(a => a.startDate <= date && date <= a.endDate).map(a => a.memberId));
}
// Membres actifs présents ce jour-là ; si tout le monde est absent, on ne bloque pas la génération.
export function availableOn(people: { id: string }[], absences: { memberId: string; startDate: string; endDate: string }[], date: string, exclude?: string) {
    const away = absentOn(absences, date);
    const present = people.filter(p => !away.has(p.id) && p.id !== exclude).map(p => p.id);
    return present.length ? present : people.filter(p => p.id !== exclude).map(p => p.id);
}
