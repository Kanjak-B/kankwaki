import { eq, asc } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { database } from '@/db';
import * as s from '@/db/schema';
import { addDays, today } from '@/lib/dates';
import { availableOn, distributeWithFallback, eligibleFor, recentLoad, skillMap, taskHistory } from '@/services/fairness';
// initial : démarre le planning ; force : prolonge d'un bloc immédiatement (sans attendre la fin du bloc courant).
export async function generatePlanning(initial = false, force = false) {
    const db = database();
    return db.transaction(async (tx) => {
        const config = await tx.select().from(s.configs).get();
        if (!config && initial)
            throw new Error('Enregistrez la configuration avant de démarrer le planning.');
        if (!config || (!initial && !config.active))
            return 0;
        const house = await tx.select().from(s.houses).get();
        if (!house)
            throw new Error('Maison non configurée.');
        const existing = await tx.select().from(s.days).orderBy(asc(s.days.date));
        const last = existing.at(-1)?.date;
        const current = today(house.timezone);
        if (!initial && !force && last && current < last)
            return 0;
        if (initial && existing.length)
            throw new Error('Le planning est déjà démarré.');
        const people = await tx.select().from(s.members).where(eq(s.members.active, true));
        const tasks = await tx.select().from(s.tasks).where(eq(s.tasks.active, true));
        const allOccurrences = await tx.select().from(s.occurrences);
        const slots = tasks.flatMap(task => allOccurrences.filter(o => o.taskId === task.id && o.position <= task.occurrencesPerDay).map(o => ({ ...o, taskName: task.name, weight: task.weight, taskId: task.id })));
        if (!people.length)
            throw new Error('Ajoutez au moins un membre actif.');
        if (!slots.length)
            throw new Error('Ajoutez au moins une tâche active.');
        const references = await tx.select().from(s.fixed);
        const owner = new Map(references.map(r => [r.occurrenceId, r.memberId]));
        const skills = await skillMap(tx);
        const activeIds = people.map(p => p.id);
        for (const task of tasks)
            if (task.occurrencesPerDay > 0 && !eligibleFor(skills, task.id, activeIds).length)
                throw new Error(`Personne ne sait faire « ${task.name} » : indiquez qui peut la réaliser.`);
        if (config.mode === 'FIXED') {
            if (slots.some(o => !people.some(p => p.id === owner.get(o.id))))
                throw new Error('La répartition fixe doit attribuer chaque occurrence à un membre actif.');
            const bad = slots.find(o => !skills.get(o.taskId)?.has(owner.get(o.id)!));
            if (bad)
                throw new Error(`${people.find(p => p.id === owner.get(bad.id))?.name} ne sait pas faire « ${bad.taskName} » : changez le responsable habituel.`);
        }
        let start = last ? addDays(last, 1) : config.startDate;
        const absences = await tx.select().from(s.absences);
        const load = await recentLoad(tx, start);
        let yesterday = last ? await taskHistory(tx, last) : new Map<string, Set<string>>();
        const slotInputs = slots.map(o => ({ id: o.id, weight: o.weight, taskId: o.taskId, eligible: eligibleFor(skills, o.taskId, activeIds) }));
        let generated = 0;
        // Rattrapage des blocs manqués, toujours par blocs complets.
        do {
            for (let i = 0; i < config.generationDays; i++) {
                const date = addDays(start, i), id = randomUUID(), timestamp = new Date().toISOString();
                const inserted = await tx.insert(s.days).values({ id, houseId: house.id, date, createdAt: timestamp }).onConflictDoNothing().returning();
                if (!inserted.length)
                    continue;
                const candidates = availableOn(people, absences, date);
                const { picks, unplaced } = distributeWithFallback(slotInputs, candidates, activeIds, load, { owner: config.mode === 'FIXED' ? owner : undefined, yesterday });
                if (unplaced.length)
                    throw new Error(`Personne ne sait faire « ${slots.find(o => o.id === unplaced[0])?.taskName} ».`);
                yesterday = new Map();
                for (const p of picks) {
                    const taskId = slots.find(o => o.id === p.slotId)!.taskId;
                    yesterday.set(taskId, new Set([...(yesterday.get(taskId) ?? []), p.memberId]));
                }
                const byId = new Map(slots.map(o => [o.id, o]));
                await tx.insert(s.assignments).values(picks.map(p => ({ id: randomUUID(), dayId: id, occurrenceId: p.slotId, memberId: p.memberId, taskName: byId.get(p.slotId)!.taskName, label: byId.get(p.slotId)!.label, createdAt: timestamp, updatedAt: timestamp })));
                generated++;
            }
            start = addDays(start, config.generationDays);
        } while (!initial && !force && addDays(start, -1) <= current);
        if (initial)
            await tx.update(s.configs).set({ active: true }).where(eq(s.configs.id, config.id));
        return generated;
    });
}
