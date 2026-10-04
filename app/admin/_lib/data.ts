import { asc } from 'drizzle-orm';
import { database } from '@/db';
import * as s from '@/db/schema';
import { addDays, isCivilDate, startOfWeek, today } from '@/lib/dates';
import { PALETTE } from '@/components/ui-bits';
import { ensureSkills } from '@/services/fairness';
import { ensureUsernames } from '@/services/usernames';
export type Query = {
    week?: string;
    error?: string;
    saved?: string;
    info?: string;
    edit?: string;
    new?: string;
    f?: string;
    v?: string;
};
// Données communes aux écrans d'administration.
export async function loadAdminData(query: Query) {
    const db = database();
    await ensureUsernames();
    const [people, tasks, occurrences, config, references, days, assignments, house, absences] = await Promise.all([db.select().from(s.members), db.select().from(s.tasks), db.select().from(s.occurrences), db.select().from(s.configs).get(), db.select().from(s.fixed), db.select().from(s.days).orderBy(asc(s.days.date)), db.select().from(s.assignments), db.select().from(s.houses).get(), db.select().from(s.absences)]);
    await db.transaction(tx => ensureSkills(tx));
    const skillRows = await db.select().from(s.skills);
    // tâche → membres qui savent la faire
    const skillsOf = new Map<string, Set<string>>();
    for (const r of skillRows)
        skillsOf.set(r.taskId, new Set([...(skillsOf.get(r.taskId) ?? []), r.memberId]));
    const timezone = house?.timezone || 'Africa/Johannesburg';
    const current = today(timezone);
    const week = startOfWeek(isCivilDate(query.week) ? query.week : current);
    const weekDates = Array.from({ length: 7 }, (_, i) => addDays(week, i));
    const sortedPeople = [...people].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    const colorOf: Record<string, number> = Object.fromEntries(sortedPeople.map((p, i) => [p.id, i % PALETTE]));
    const taskById = new Map(tasks.map(t => [t.id, t]));
    const weightOfOccurrence = new Map(occurrences.map(o => [o.id, taskById.get(o.taskId)?.weight ?? 1]));
    return { db, people: sortedPeople, activePeople: sortedPeople.filter(p => p.active), colorOf, tasks, occurrences, config, references, days, assignments, house, absences, timezone, current, week, weekDates, weightOfOccurrence, skillsOf };
}
export type AdminData = Awaited<ReturnType<typeof loadAdminData>>;
