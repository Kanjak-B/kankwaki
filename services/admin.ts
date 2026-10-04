import { and, eq, gte, inArray, lte } from 'drizzle-orm';
import { randomInt, randomUUID } from 'node:crypto';
import { database } from '@/db';
import * as s from '@/db/schema';
import { today } from '@/lib/dates';
import { availableOn, distribute, recentLoad, type Tx } from '@/services/fairness';
import { syncFutureTx } from '@/services/sync';
async function currentDate(tx: Tx) { return today((await tx.select().from(s.houses).get())?.timezone || 'Africa/Johannesburg'); }
function shuffle<T>(list: T[]) { const copy = [...list]; for (let i = copy.length - 1; i > 0; i--) { const j = randomInt(i + 1); [copy[i], copy[j]] = [copy[j], copy[i]]; } return copy; }
// Retire un membre : ses tâches à venir sont redistribuées, l'historique est conservé (membre alors désactivé).
export async function removeMember(id: string) {
    return database().transaction(async (tx) => {
        const member = await tx.select().from(s.members).where(eq(s.members.id, id)).get();
        if (!member)
            throw new Error('Membre introuvable.');
        const current = await currentDate(tx);
        const others = (await tx.select().from(s.members).where(eq(s.members.active, true))).filter(m => m.id !== id);
        const future = (await tx.select({ id: s.assignments.id, done: s.assignments.doneAt }).from(s.assignments).innerJoin(s.days, eq(s.days.id, s.assignments.dayId)).where(and(eq(s.assignments.memberId, id), gte(s.days.date, current)))).filter(a => !a.done);
        if (future.length && !others.length)
            throw new Error('Ajoutez un autre membre actif avant de retirer celui-ci : ses tâches à venir doivent être redistribuées.');
        await tx.update(s.members).set({ active: false, pinHash: null, calendarToken: null, updatedAt: new Date().toISOString() }).where(eq(s.members.id, id));
        await tx.delete(s.fixed).where(eq(s.fixed.memberId, id));
        const moved = await syncFutureTx(tx);
        const remaining = await tx.select({ id: s.assignments.id }).from(s.assignments).where(eq(s.assignments.memberId, id)).limit(1);
        if (remaining.length)
            return { outcome: 'archived' as const, moved: moved.moved };
        await tx.delete(s.absences).where(eq(s.absences.memberId, id));
        await tx.delete(s.members).where(eq(s.members.id, id));
        return { outcome: 'deleted' as const, moved: moved.moved };
    });
}
// Supprime une tâche : les occurrences à venir disparaissent, l'historique est conservé (tâche alors désactivée).
export async function removeTask(id: string) {
    return database().transaction(async (tx) => {
        const task = await tx.select().from(s.tasks).where(eq(s.tasks.id, id)).get();
        if (!task)
            throw new Error('Tâche introuvable.');
        const occurrenceIds = (await tx.select({ id: s.occurrences.id }).from(s.occurrences).where(eq(s.occurrences.taskId, id))).map(o => o.id);
        await tx.update(s.tasks).set({ active: false, updatedAt: new Date().toISOString() }).where(eq(s.tasks.id, id));
        if (occurrenceIds.length)
            await tx.delete(s.fixed).where(inArray(s.fixed.occurrenceId, occurrenceIds));
        await syncFutureTx(tx);
        const remaining = occurrenceIds.length ? await tx.select({ id: s.assignments.id }).from(s.assignments).where(inArray(s.assignments.occurrenceId, occurrenceIds)).limit(1) : [];
        if (remaining.length)
            return 'archived' as const;
        if (occurrenceIds.length)
            await tx.delete(s.occurrences).where(inArray(s.occurrences.id, occurrenceIds));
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
// Sauvegarde complète (sans secrets) pour export JSON.
export async function exportData() {
    const db = database();
    const [houses, members, tasks, occurrences, configs, fixed, days, assignments, absences, activity] = await Promise.all([db.select().from(s.houses), db.select().from(s.members), db.select().from(s.tasks), db.select().from(s.occurrences), db.select().from(s.configs), db.select().from(s.fixed), db.select().from(s.days), db.select().from(s.assignments), db.select().from(s.absences), db.select().from(s.activity)]);
    return { exportedAt: new Date().toISOString(), version: 1, houses, members: members.map(m => ({ id: m.id, houseId: m.houseId, name: m.name, icon: m.icon, active: m.active, createdAt: m.createdAt, updatedAt: m.updatedAt, hasPin: !!m.pinHash })), tasks, occurrences, configs, fixed, days, assignments, absences, activity };
}
