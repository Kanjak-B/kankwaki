'use server';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { database } from '@/db';
import * as s from '@/db/schema';
import { createSession, hashPassword, requireAdmin, verifyPassword } from '@/lib/auth';
import { generatePlanning } from '@/services/planning';
import { autoFixed, declareAbsence, removeAbsence, removeMember, removeTask, reshuffle } from '@/services/admin';
import { startOfWeek } from '@/lib/dates';
const name = z.string().trim().min(1, 'Le nom est obligatoire.').max(100);
const civilDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => !Number.isNaN(Date.parse(v + 'T12:00:00Z')) && new Date(v + 'T12:00:00Z').toISOString().slice(0, 10) === v, 'Date invalide.');
export async function login(form: FormData) {
    const db = database();
    const admin = await db.select().from(s.admins).where(eq(s.admins.username, String(form.get('username')))).get();
    if (!admin || !verifyPassword(String(form.get('password')), admin.passwordHash))
        redirect('/admin/login?error=1');
    await createSession();
    redirect('/admin');
}
export async function logout() { (await cookies()).delete('admin-session'); redirect('/'); }
export async function mutate(form: FormData) {
    await requireAdmin();
    const db = database();
    const kind = String(form.get('kind'));
    const remove = form.get('intent') === 'delete';
    let section = 'settings';
    let selectedDate = '';
    let info = '';
    try {
        const timestamp = new Date().toISOString();
        if (kind === 'member' && remove) {
            section = 'members';
            info = await removeMember(z.string().min(1).parse(form.get('id'))) === 'deleted' ? 'Membre supprimé. Ses tâches à venir ont été redistribuées.' : 'Membre désactivé (son historique est conservé). Ses tâches à venir ont été redistribuées.';
        }
        else if (kind === 'task' && remove) {
            section = 'tasks';
            info = await removeTask(z.string().min(1).parse(form.get('id'))) === 'deleted' ? 'Tâche supprimée.' : 'Tâche désactivée (son historique est conservé). Les occurrences à venir ont été retirées.';
        }
        else if (kind === 'absence') {
            section = 'members';
            const moved = await declareAbsence(z.string().min(1, 'Choisissez un membre.').parse(form.get('memberId')), civilDate.parse(form.get('from')), civilDate.parse(form.get('to')));
            info = moved ? 'Absence enregistrée, ' + moved + ' tâche(s) redistribuée(s).' : 'Absence enregistrée.';
        }
        else if (kind === 'deleteAbsence') {
            section = 'members';
            await removeAbsence(z.string().min(1).parse(form.get('id')));
            info = 'Absence supprimée.';
        }
        else if (kind === 'autoFixed') {
            info = (await autoFixed()) + ' occurrences réparties automatiquement et enregistrées.';
        }
        else if (kind === 'shuffle') {
            section = 'planning';
            const from = civilDate.parse(form.get('from')), to = civilDate.parse(form.get('to'));
            selectedDate = from;
            info = (await reshuffle(from, to)) + ' tâches redistribuées équitablement.';
        }
        else if (kind === 'member') {
            section = 'members';
            const id = String(form.get('id') || randomUUID());
            const values: { name: string; emoji: string | null; active: boolean; updatedAt: string; pinHash?: string | null } = { name: name.parse(form.get('name')), emoji: String(form.get('emoji') || '').trim().slice(0, 8) || null, active: form.get('active') === 'on', updatedAt: timestamp };
            const pin = String(form.get('pin') || '').trim();
            if (form.get('clearPin') === 'on')
                values.pinHash = null;
            else if (pin)
                values.pinHash = hashPassword(z.string().regex(/^\d{4,6}$/, 'Le code doit contenir 4 à 6 chiffres.').parse(pin));
            await db.insert(s.members).values({ id, houseId: 'home', createdAt: timestamp, ...values }).onConflictDoUpdate({ target: s.members.id, set: values });
        }
        else if (kind === 'task') {
            section = 'tasks';
            const id = String(form.get('id') || randomUUID());
            const count = z.coerce.number().int().min(1).max(24).parse(form.get('count'));
            const taskName = name.parse(form.get('name'));
            const weight = z.coerce.number().int().min(1).max(5).parse(form.get('weight') || 1);
            const labels = String(form.get('labels') || '').split(',').map(v => v.trim().slice(0, 80));
            await db.transaction(async (tx) => {
                await tx.insert(s.tasks).values({ id, houseId: 'home', name: taskName, occurrencesPerDay: count, weight, active: form.get('active') === 'on', createdAt: timestamp, updatedAt: timestamp }).onConflictDoUpdate({ target: s.tasks.id, set: { name: taskName, occurrencesPerDay: count, weight, active: form.get('active') === 'on', updatedAt: timestamp } });
                for (let i = 1; i <= count; i++)
                    await tx.insert(s.occurrences).values({ id: id + ':' + i, taskId: id, position: i, label: labels[i - 1] || '#' + i }).onConflictDoUpdate({ target: s.occurrences.id, set: { label: labels[i - 1] || '#' + i } });
            });
        }
        else if (kind === 'settings') {
            const startDate = civilDate.parse(form.get('startDate'));
            const generationDays = z.coerce.number().int().min(1).max(365).parse(form.get('generationDays'));
            const mode = z.enum(['FIXED', 'RANDOM']).parse(form.get('mode'));
            const timezone = z.string().min(1).parse(form.get('timezone'));
            try {
                new Intl.DateTimeFormat('fr', { timeZone: timezone });
            }
            catch {
                throw new Error('Fuseau horaire invalide.');
            }
            await db.transaction(async (tx) => {
                const current = await tx.select().from(s.configs).get();
                await tx.insert(s.configs).values({ id: 'config', startDate, generationDays, mode, active: false }).onConflictDoUpdate({ target: s.configs.id, set: { startDate: current?.active ? current.startDate : startDate, generationDays, mode } });
                await tx.update(s.houses).set({ timezone }).where(eq(s.houses.id, 'home'));
                const people = await tx.select().from(s.members).where(eq(s.members.active, true));
                const occurrences = await tx.select().from(s.occurrences);
                for (const o of occurrences) {
                    const member = String(form.get('fixed:' + o.id) || '');
                    if (member) {
                        if (!people.some(p => p.id === member))
                            throw new Error('Membre inactif ou invalide.');
                        await tx.insert(s.fixed).values({ occurrenceId: o.id, memberId: member }).onConflictDoUpdate({ target: s.fixed.occurrenceId, set: { memberId: member } });
                    }
                    else
                        await tx.delete(s.fixed).where(eq(s.fixed.occurrenceId, o.id));
                }
            });
        }
        else if (kind === 'start')
            await generatePlanning(true);
        else if (kind === 'assignment') {
            section = 'planning';
            const id = z.string().min(1).parse(form.get('id'));
            const memberId = z.string().min(1).parse(form.get('memberId'));
            const member = await db.select().from(s.members).where(eq(s.members.id, memberId)).get();
            if (!member?.active)
                throw new Error('Choisissez un membre actif.');
            const assignment = await db.select().from(s.assignments).where(eq(s.assignments.id, id)).get();
            if (!assignment)
                throw new Error('Cette assignation est introuvable.');
            const day = await db.select().from(s.days).where(eq(s.days.id, assignment.dayId)).get();
            selectedDate = day?.date || '';
            await db.update(s.assignments).set({ memberId, updatedAt: timestamp }).where(eq(s.assignments.id, id));
        }
        else
            throw new Error('Action invalide.');
    }
    catch (error) {
        const message = error instanceof z.ZodError ? error.issues[0].message : error instanceof Error ? error.message : 'Action impossible.';
        redirect('/admin/' + section + '?error=' + encodeURIComponent(message));
    }
    revalidatePath('/', 'layout');
    redirect('/admin/' + section + '?saved=1' + (info ? '&info=' + encodeURIComponent(info) : '') + (selectedDate ? '&week=' + startOfWeek(selectedDate) : ''));
}
