import { and, eq, gte, inArray, lte } from 'drizzle-orm';
import { randomInt, randomUUID } from 'node:crypto';
import { database } from '@/db';
import * as s from '@/db/schema';
import { today } from '@/lib/dates';
import { availableOn, distribute, recentLoad, type Tx } from '@/services/fairness';
async function currentDate(tx: Tx) { return today((await tx.select().from(s.houses).get())?.timezone || 'Africa/Johannesburg'); }
function shuffle<T>(list: T[]) { const copy = [...list]; for (let i = copy.length - 1; i > 0; i--) { const j = randomInt(i + 1); [copy[i], copy[j]] = [copy[j], copy[i]]; } return copy; }
// Retire un membre : ses tâches à venir sont redistribuées, l'historique est conservé (membre alors désactivé).
export async function removeMember(id: string) {
    return database().transaction(async (tx) => {
        const current = await currentDate(tx);
        const others = (await tx.select().from(s.members).where(eq(s.members.active, true))).filter(m => m.id !== id);
        const mine = await tx.select({ id: s.assignments.id, date: s.days.date }).from(s.assignments).innerJoin(s.days, eq(s.days.id, s.assignments.dayId)).where(eq(s.assignments.memberId, id));
        const future = mine.filter(a => a.date >= current);
        if (future.length && !others.length)
            throw new Error('Ajoutez un autre membre actif avant de retirer celui-ci : ses tâches à venir doivent être redistribuées.');
        const load = new Map(others.map(o => [o.id, 0]));
        const upcoming = await tx.select({ memberId: s.assignments.memberId }).from(s.assignments).innerJoin(s.days, eq(s.days.id, s.assignments.dayId)).where(gte(s.days.date, current));
        for (const a of upcoming)
            if (load.has(a.memberId))
                load.set(a.memberId, load.get(a.memberId)! + 1);
        for (const a of future) {
            const [target] = [...load.entries()].sort((x, y) => x[1] - y[1]);
            await tx.update(s.assignments).set({ memberId: target[0], updatedAt: new Date().toISOString() }).where(eq(s.assignments.id, a.id));
            load.set(target[0], target[1] + 1);
        }
        await tx.delete(s.fixed).where(eq(s.fixed.memberId, id));
        if (mine.length > future.length) {
            await tx.update(s.members).set({ active: false, pinHash: null, updatedAt: new Date().toISOString() }).where(eq(s.members.id, id));
            return 'archived' as const;
        }
        await tx.delete(s.members).where(eq(s.members.id, id));
        return 'deleted' as const;
    });
}
// Supprime une tâche : les occurrences à venir disparaissent, l'historique est conservé (tâche alors désactivée).
export async function removeTask(id: string) {
    return database().transaction(async (tx) => {
        const current = await currentDate(tx);
        const occurrenceIds = (await tx.select({ id: s.occurrences.id }).from(s.occurrences).where(eq(s.occurrences.taskId, id))).map(o => o.id);
        if (occurrenceIds.length) {
            const linked = await tx.select({ id: s.assignments.id, date: s.days.date }).from(s.assignments).innerJoin(s.days, eq(s.days.id, s.assignments.dayId)).where(inArray(s.assignments.occurrenceId, occurrenceIds));
            const future = linked.filter(a => a.date >= current).map(a => a.id);
            if (future.length)
                await tx.delete(s.assignments).where(inArray(s.assignments.id, future));
            await tx.delete(s.fixed).where(inArray(s.fixed.occurrenceId, occurrenceIds));
            if (linked.length > future.length) {
                await tx.update(s.tasks).set({ active: false, updatedAt: new Date().toISOString() }).where(eq(s.tasks.id, id));
                return 'archived' as const;
            }
            await tx.delete(s.occurrences).where(inArray(s.occurrences.id, occurrenceIds));
        }
        await tx.delete(s.tasks).where(eq(s.tasks.id, id));
        return 'deleted' as const;
    });
}
// Répartition de référence automatique : chaque occurrence active est donnée à tour de rôle aux membres actifs.
export async function autoFixed() {
    return database().transaction(async (tx) => {
        const people = shuffle(await tx.select().from(s.members).where(eq(s.members.active, true)));
        if (!people.length)
            throw new Error('Ajoutez au moins un membre actif.');
        const tasks = await tx.select().from(s.tasks).where(eq(s.tasks.active, true));
        const occurrences = await tx.select().from(s.occurrences);
        const slots = tasks.flatMap(t => occurrences.filter(o => o.taskId === t.id && o.position <= t.occurrencesPerDay));
        if (!slots.length)
            throw new Error('Ajoutez au moins une tâche active.');
        await tx.delete(s.fixed);
        for (const [i, o] of slots.entries())
            await tx.insert(s.fixed).values({ occurrenceId: o.id, memberId: people[i % people.length].id });
        return slots.length;
    });
}
// Assignations (non faites) des journées [from, to] avec leur date et le poids de leur tâche.
async function openAssignments(tx: Tx, from: string, to: string) {
    return tx.select({ id: s.assignments.id, memberId: s.assignments.memberId, occurrenceId: s.assignments.occurrenceId, dayId: s.assignments.dayId, doneAt: s.assignments.doneAt, date: s.days.date, weight: s.tasks.weight })
        .from(s.assignments)
        .innerJoin(s.days, eq(s.days.id, s.assignments.dayId))
        .innerJoin(s.occurrences, eq(s.occurrences.id, s.assignments.occurrenceId))
        .innerJoin(s.tasks, eq(s.tasks.id, s.occurrences.taskId))
        .where(and(gte(s.days.date, from), lte(s.days.date, to)));
}
// Mélange équitablement (charge, poids, absences) les assignations non faites des journées de [from, to] non passées.
export async function reshuffle(from: string, to: string) {
    return database().transaction(async (tx) => {
        const current = await currentDate(tx);
        const lower = from < current ? current : from;
        const people = await tx.select().from(s.members).where(eq(s.members.active, true));
        if (!people.length)
            throw new Error('Ajoutez au moins un membre actif.');
        const absences = await tx.select().from(s.absences);
        const rows = await openAssignments(tx, lower, to);
        const load = await recentLoad(tx, lower);
        let changed = 0;
        for (const date of [...new Set(rows.map(r => r.date))].sort()) {
            const dayRows = rows.filter(r => r.date === date);
            for (const done of dayRows.filter(r => r.doneAt))
                load.set(done.memberId, (load.get(done.memberId) ?? 0) + done.weight);
            const open = dayRows.filter(r => !r.doneAt);
            const picks = distribute(open.map(r => ({ id: r.id, weight: r.weight })), availableOn(people, absences, date), load);
            for (const p of picks) {
                await tx.update(s.assignments).set({ memberId: p.memberId, offered: false, updatedAt: new Date().toISOString() }).where(eq(s.assignments.id, p.slotId));
                changed++;
            }
        }
        return changed;
    });
}
// Déclare une absence et redistribue les tâches à venir (non faites) de la personne sur la période.
export async function declareAbsence(memberId: string, startDate: string, endDate: string) {
    if (endDate < startDate)
        throw new Error('La date de fin précède la date de début.');
    return database().transaction(async (tx) => {
        const current = await currentDate(tx);
        const member = await tx.select().from(s.members).where(eq(s.members.id, memberId)).get();
        if (!member)
            throw new Error('Membre introuvable.');
        await tx.insert(s.absences).values({ id: randomUUID(), memberId, startDate, endDate, createdAt: new Date().toISOString() });
        const people = await tx.select().from(s.members).where(eq(s.members.active, true));
        const absences = await tx.select().from(s.absences);
        const lower = startDate < current ? current : startDate;
        const rows = (await openAssignments(tx, lower, endDate)).filter(r => r.memberId === memberId && !r.doneAt);
        const load = await recentLoad(tx, lower);
        let moved = 0;
        for (const date of [...new Set(rows.map(r => r.date))].sort()) {
            const candidates = availableOn(people, absences, date, memberId);
            if (!candidates.length)
                continue;
            const picks = distribute(rows.filter(r => r.date === date).map(r => ({ id: r.id, weight: r.weight })), candidates, load);
            for (const p of picks) {
                await tx.update(s.assignments).set({ memberId: p.memberId, offered: false, updatedAt: new Date().toISOString() }).where(eq(s.assignments.id, p.slotId));
                moved++;
            }
        }
        return moved;
    });
}
export async function removeAbsence(id: string) { await database().delete(s.absences).where(eq(s.absences.id, id)); }
