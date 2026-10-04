import { eq, asc } from 'drizzle-orm';
import { randomInt, randomUUID } from 'node:crypto';
import { database } from '@/db';
import * as s from '@/db/schema';
import { addDays, today } from '@/lib/dates';
export async function generatePlanning(initial = false) {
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
        if (!initial && last && current < last)
            return 0;
        if (initial && existing.length)
            throw new Error('Le planning est déjà démarré.');
        const people = await tx.select().from(s.members).where(eq(s.members.active, true));
        const tasks = await tx.select().from(s.tasks).where(eq(s.tasks.active, true));
        const allOccurrences = await tx.select().from(s.occurrences);
        const slots = tasks.flatMap(task => allOccurrences.filter(o => o.taskId === task.id && o.position <= task.occurrencesPerDay).map(o => ({ ...o, taskName: task.name })));
        if (!people.length)
            throw new Error('Ajoutez au moins un membre actif.');
        if (!slots.length)
            throw new Error('Ajoutez au moins une tâche active.');
        const references = await tx.select().from(s.fixed);
        const owner = new Map(references.map(r => [r.occurrenceId, r.memberId]));
        if (config.mode === 'FIXED' && slots.some(o => !people.some(p => p.id === owner.get(o.id))))
            throw new Error('La répartition fixe doit attribuer chaque occurrence à un membre actif.');
        let start = last ? addDays(last, 1) : config.startDate;
        let generated = 0;
        // Rattrapage des blocs manqués, toujours par blocs complets.
        do {
            for (let i = 0; i < config.generationDays; i++) {
                const date = addDays(start, i), id = randomUUID(), timestamp = new Date().toISOString();
                const inserted = await tx.insert(s.days).values({ id, houseId: house.id, date, createdAt: timestamp }).onConflictDoNothing().returning();
                if (!inserted.length)
                    continue;
                const shuffled = [...people];
                for (let j = shuffled.length - 1; j > 0; j--) {
                    const k = randomInt(j + 1);
                    [shuffled[j], shuffled[k]] = [shuffled[k], shuffled[j]];
                }
                const shuffledSlots = [...slots];
                for (let j = shuffledSlots.length - 1; j > 0; j--) {
                    const k = randomInt(j + 1);
                    [shuffledSlots[j], shuffledSlots[k]] = [shuffledSlots[k], shuffledSlots[j]];
                }
                await tx.insert(s.assignments).values(shuffledSlots.map((o, j) => ({ id: randomUUID(), dayId: id, occurrenceId: o.id, memberId: config.mode === 'FIXED' ? owner.get(o.id)! : shuffled[j % shuffled.length].id, taskName: o.taskName, label: o.label, createdAt: timestamp, updatedAt: timestamp })));
                generated++;
            }
            start = addDays(start, config.generationDays);
        } while (!initial && addDays(start, -1) <= current);
        if (initial)
            await tx.update(s.configs).set({ active: true }).where(eq(s.configs.id, config.id));
        return generated;
    });
}
