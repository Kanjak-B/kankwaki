import { eq, gte } from 'drizzle-orm';
import { database } from '@/db';
import * as s from '@/db/schema';
import { addDays } from '@/lib/dates';
export type Entry = { id: string; memberId: string; taskId: string; date: string; taskName: string; label: string; weight: number; done: boolean; offered: boolean };
// Toutes les assignations depuis `since`, avec date et poids de la tâche.
export async function entriesSince(since: string): Promise<Entry[]> {
    const rows = await database().select({ id: s.assignments.id, memberId: s.assignments.memberId, taskId: s.occurrences.taskId, date: s.days.date, taskName: s.assignments.taskName, label: s.assignments.label, weight: s.tasks.weight, doneAt: s.assignments.doneAt, offered: s.assignments.offered })
        .from(s.assignments)
        .innerJoin(s.days, eq(s.days.id, s.assignments.dayId))
        .innerJoin(s.occurrences, eq(s.occurrences.id, s.assignments.occurrenceId))
        .innerJoin(s.tasks, eq(s.tasks.id, s.occurrences.taskId))
        .where(gte(s.days.date, since));
    return rows.map(r => ({ id: r.id, memberId: r.memberId, taskId: r.taskId, date: r.date, taskName: r.taskName, label: r.label, weight: r.weight, done: !!r.doneAt, offered: r.offered }));
}
// Série : jours consécutifs (en remontant depuis aujourd'hui) où toutes les tâches de la personne sont faites.
// Les jours sans tâche sont neutres ; la journée en cours ne casse pas la série tant qu'elle n'est pas terminée.
export function streak(entries: Entry[], memberId: string, current: string) {
    const byDate = new Map<string, Entry[]>();
    for (const e of entries)
        if (e.memberId === memberId && e.date <= current)
            byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
    let count = 0;
    for (let d = current, i = 0; i < 60; d = addDays(d, -1), i++) {
        const list = byDate.get(d);
        if (!list)
            continue;
        if (list.every(e => e.done))
            count++;
        else if (d !== current)
            break;
    }
    return count;
}
export type Score = { memberId: string; points: number; done: number; total: number; streak: number };
// Classement d'une plage de dates (points = poids des tâches faites).
export function scores(entries: Entry[], memberIds: string[], from: string, to: string, current: string): Score[] {
    return memberIds.map(memberId => {
        const mine = entries.filter(e => e.memberId === memberId && e.date >= from && e.date <= to);
        return { memberId, points: mine.filter(e => e.done).reduce((n, e) => n + e.weight, 0), done: mine.filter(e => e.done).length, total: mine.length, streak: streak(entries, memberId, current) };
    }).sort((a, b) => b.points - a.points || b.done - a.done);
}
