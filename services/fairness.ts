import { randomInt } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { database } from '@/db';
import * as s from '@/db/schema';
import { addDays } from '@/lib/dates';
export const LOAD_WINDOW_DAYS = 28;
// À partir de ce poids, une tâche est « lourde » : jamais deux le même jour pour la même personne (tant que c'est possible).
export const HEAVY_WEIGHT = 4;
export type Tx = Parameters<Parameters<ReturnType<typeof database>['transaction']>[0]>[0];
export function shuffle<T>(list: T[]) { const copy = [...list]; for (let i = copy.length - 1; i > 0; i--) { const j = randomInt(i + 1); [copy[i], copy[j]] = [copy[j], copy[i]]; } return copy; }
export type Slot = {
    id: string;
    weight: number;
    taskId?: string;
    /** Membres qui savent faire cette tâche (absent = tout le monde). */
    eligible?: string[];
};
export type DistributeOptions = {
    /** Responsable de référence par créneau (mode fixe). */
    owner?: Map<string, string>;
    /** Pour chaque tâche, qui l'a faite la veille (on évite de la lui redonner). */
    yesterday?: Map<string, Set<string>>;
};
// Répartit les créneaux d'une journée. Règles, par ordre d'importance :
//  1. seuls les membres qui savent faire la tâche sont possibles (sinon le créneau est « unplaced »),
//  2. jamais deux tâches lourdes à la même personne le même jour si quelqu'un d'autre peut les prendre,
//  3. pas plus que sa juste part de points dans la journée (plafond souple),
//  4. on choisit le moins chargé sur les 28 derniers jours (poids des tâches),
//  5. on évite de redonner la même tâche que la veille.
// `load` est mis à jour (charge cumulée par membre).
export function distribute(slots: Slot[], candidates: string[], load: Map<string, number>, options: DistributeOptions = {}) {
    const order = shuffle(candidates);
    for (const id of order)
        if (!load.has(id))
            load.set(id, 0);
    const total = slots.reduce((n, sl) => n + sl.weight, 0), heaviest = Math.max(0, ...slots.map(sl => sl.weight));
    const cap = Math.max(Math.ceil(total / Math.max(1, candidates.length)), heaviest);
    const dayLoad = new Map<string, number>(), heavyToday = new Map<string, number>();
    const picks: {
        slotId: string;
        memberId: string;
    }[] = [];
    const unplaced: string[] = [];
    for (const slot of shuffle(slots).sort((a, b) => b.weight - a.weight)) {
        const pool = order.filter(id => !slot.eligible || slot.eligible.includes(id));
        if (!pool.length) {
            unplaced.push(slot.id);
            continue;
        }
        const heavy = slot.weight >= HEAVY_WEIGHT, fixedOwner = options.owner?.get(slot.id);
        let chosen = fixedOwner && pool.includes(fixedOwner) ? fixedOwner : undefined;
        if (!chosen) {
            let best = Infinity;
            for (const id of pool) {
                const score = load.get(id)!
                    + (heavy && (heavyToday.get(id) ?? 0) > 0 ? 1000 : 0)
                    + ((dayLoad.get(id) ?? 0) + slot.weight > cap ? 200 : 0)
                    + (slot.taskId && options.yesterday?.get(slot.taskId)?.has(id) ? slot.weight * 0.75 : 0);
                if (score < best) {
                    best = score;
                    chosen = id;
                }
            }
        }
        load.set(chosen!, load.get(chosen!)! + slot.weight);
        dayLoad.set(chosen!, (dayLoad.get(chosen!) ?? 0) + slot.weight);
        if (heavy)
            heavyToday.set(chosen!, (heavyToday.get(chosen!) ?? 0) + 1);
        picks.push({ slotId: slot.id, memberId: chosen! });
    }
    return { picks, unplaced };
}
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
// Pour chaque tâche, les membres qui l'ont faite le jour `date` (rotation).
export async function taskHistory(tx: Tx, date: string) {
    const rows = await tx.select({ taskId: s.occurrences.taskId, memberId: s.assignments.memberId })
        .from(s.assignments)
        .innerJoin(s.days, eq(s.days.id, s.assignments.dayId))
        .innerJoin(s.occurrences, eq(s.occurrences.id, s.assignments.occurrenceId))
        .where(eq(s.days.date, date));
    const map = new Map<string, Set<string>>();
    for (const r of rows)
        map.set(r.taskId, new Set([...(map.get(r.taskId) ?? []), r.memberId]));
    return map;
}
// Compétences : tâche → membres qui savent la faire. Une tâche sans aucune compétence enregistrée
// (données d'avant cette fonctionnalité) est d'abord ouverte à tous les membres existants.
export async function ensureSkills(tx: Tx) {
    const [tasks, members, rows] = await Promise.all([tx.select({ id: s.tasks.id }).from(s.tasks), tx.select({ id: s.members.id }).from(s.members), tx.select().from(s.skills)]);
    const known = new Set(rows.map(r => r.taskId));
    const missing = tasks.filter(t => !known.has(t.id)).flatMap(t => members.map(m => ({ memberId: m.id, taskId: t.id })));
    if (missing.length)
        await tx.insert(s.skills).values(missing).onConflictDoNothing();
}
export async function skillMap(tx: Tx) {
    await ensureSkills(tx);
    const map = new Map<string, Set<string>>();
    for (const r of await tx.select().from(s.skills))
        map.set(r.taskId, new Set([...(map.get(r.taskId) ?? []), r.memberId]));
    return map;
}
export const eligibleFor = (skills: Map<string, Set<string>>, taskId: string, memberIds: Iterable<string>) => [...memberIds].filter(id => skills.get(taskId)?.has(id));
export function absentOn(absences: {
    memberId: string;
    startDate: string;
    endDate: string;
}[], date: string) {
    return new Set(absences.filter(a => a.startDate <= date && date <= a.endDate).map(a => a.memberId));
}
// Membres actifs présents ce jour-là ; si tout le monde est absent, on ne bloque pas la génération.
export function availableOn(people: {
    id: string;
}[], absences: {
    memberId: string;
    startDate: string;
    endDate: string;
}[], date: string, exclude?: string) {
    const away = absentOn(absences, date);
    const present = people.filter(p => !away.has(p.id) && p.id !== exclude).map(p => p.id);
    return present.length ? present : people.filter(p => p.id !== exclude).map(p => p.id);
}
// Répartit en tenant compte des absences, puis, pour les créneaux que seuls des absents savent faire, ignore l'absence.
export function distributeWithFallback(slots: Slot[], present: string[], everyone: string[], load: Map<string, number>, options: DistributeOptions = {}) {
    const first = distribute(slots, present, load, options);
    if (!first.unplaced.length)
        return first;
    const retry = distribute(slots.filter(sl => first.unplaced.includes(sl.id)), everyone, load, options);
    return { picks: [...first.picks, ...retry.picks], unplaced: retry.unplaced };
}
