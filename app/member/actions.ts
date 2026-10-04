'use server';
import { and, eq, isNull } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { database } from '@/db';
import * as s from '@/db/schema';
import { createMemberSession, currentMemberId, verifyPasswordOrDummy } from '@/lib/auth';
import { addDays, today } from '@/lib/dates';
import { declareAbsence, removeAbsence } from '@/services/admin';
import { logActivity } from '@/services/activity';
import { clearFailures, isLocked, registerFailure } from '@/services/throttle';
// Fenêtre pendant laquelle un membre peut encore cocher / décocher une tâche passée.
const EDIT_WINDOW_DAYS = 7;
const newToken = () => randomBytes(18).toString('hex');
export async function memberLogin(form: FormData) {
    const memberId = String(form.get('memberId') || '').slice(0, 100), pin = String(form.get('pin') || '').slice(0, 12), key = 'member:' + memberId;
    if (await isLocked(key))
        redirect('/?view=me&error=locked');
    const db = database();
    const member = await db.select().from(s.members).where(eq(s.members.id, memberId)).get();
    if (!verifyPasswordOrDummy(pin, member?.active ? member.pinHash ?? undefined : undefined)) {
        await registerFailure(key);
        redirect('/?view=me&error=1');
    }
    await clearFailures(key);
    if (!member!.calendarToken)
        await db.update(s.members).set({ calendarToken: newToken() }).where(eq(s.members.id, member!.id));
    await createMemberSession(member!.id);
    redirect('/?view=me');
}
export async function memberLogout() { (await cookies()).delete('member-session'); redirect('/'); }
async function requireMember() {
    const memberId = await currentMemberId();
    const member = memberId ? await database().select().from(s.members).where(eq(s.members.id, memberId)).get() : undefined;
    if (!member?.active)
        throw new Error('Connectez-vous pour continuer.');
    return member;
}
async function houseToday() { return today((await database().select().from(s.houses).get())?.timezone || 'Africa/Johannesburg'); }
async function loadAssignment(assignmentId: string) {
    const db = database();
    const a = await db.select().from(s.assignments).where(eq(s.assignments.id, z.string().min(1).max(100).parse(assignmentId))).get();
    if (!a)
        throw new Error('Tâche introuvable.');
    const day = await db.select().from(s.days).where(eq(s.days.id, a.dayId)).get();
    return { a, date: day!.date };
}
// Coche / décoche une de ses tâches : jamais dans le futur, ni au-delà de la fenêtre de correction.
export async function toggleDone(assignmentId: string) {
    const me = await requireMember(), { a, date } = await loadAssignment(assignmentId), current = await houseToday();
    if (a.memberId !== me.id)
        throw new Error('Cette tâche n’est pas la vôtre.');
    if (date > current)
        throw new Error('Cette journée n’a pas encore commencé.');
    if (date < addDays(current, -EDIT_WINDOW_DAYS))
        throw new Error('Cette journée est trop ancienne pour être modifiée.');
    const db = database(), now = new Date().toISOString();
    const done = !a.doneAt;
    const changed = await db.update(s.assignments).set({ doneAt: done ? now : null, offered: false, updatedAt: now }).where(and(eq(s.assignments.id, a.id), eq(s.assignments.memberId, me.id))).returning({ id: s.assignments.id });
    if (!changed.length)
        throw new Error('Cette tâche vient de changer, rechargez la page.');
    await logActivity(db, me.id, 'done', `${me.name} ${done ? 'a fait' : 'a décoché'} « ${a.taskName}${a.label.startsWith('#') ? '' : ' · ' + a.label} » du ${date}`);
    revalidatePath('/');
}
// « Passer la main » : la tâche rejoint la liste à reprendre (ou en sort).
export async function offerTask(assignmentId: string) {
    const me = await requireMember(), { a, date } = await loadAssignment(assignmentId);
    if (a.memberId !== me.id || a.doneAt)
        throw new Error('Action impossible.');
    if (date < await houseToday())
        throw new Error('Cette journée est passée.');
    const db = database();
    const changed = await db.update(s.assignments).set({ offered: !a.offered, updatedAt: new Date().toISOString() }).where(and(eq(s.assignments.id, a.id), eq(s.assignments.memberId, me.id), isNull(s.assignments.doneAt))).returning({ id: s.assignments.id });
    if (!changed.length)
        throw new Error('Cette tâche vient de changer, rechargez la page.');
    await logActivity(db, me.id, 'offer', `${me.name} ${a.offered ? 'a repris' : 'propose'} « ${a.taskName} » du ${date}`);
    revalidatePath('/');
}
// Reprend une tâche proposée par quelqu'un d'autre. La condition SQL empêche que deux personnes la prennent en même temps.
export async function takeTask(assignmentId: string) {
    const me = await requireMember(), { a, date } = await loadAssignment(assignmentId);
    if (date < await houseToday())
        throw new Error('Cette journée est passée.');
    const db = database();
    const changed = await db.update(s.assignments).set({ memberId: me.id, offered: false, updatedAt: new Date().toISOString() }).where(and(eq(s.assignments.id, a.id), eq(s.assignments.offered, true), isNull(s.assignments.doneAt))).returning({ id: s.assignments.id });
    if (!changed.length)
        throw new Error('Cette tâche n’est plus disponible.');
    await logActivity(db, me.id, 'take', `${me.name} a pris « ${a.taskName} » du ${date}`);
    revalidatePath('/');
}
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide.');
export async function addMyAbsence(form: FormData) {
    const me = await requireMember();
    let message = '';
    try {
        const from = date.parse(form.get('from')), to = date.parse(form.get('to'));
        if (from < await houseToday())
            throw new Error('L’absence ne peut pas commencer dans le passé.');
        const moved = await declareAbsence(me.id, from, to);
        message = moved ? moved + ' tâche' + (moved > 1 ? 's ont été redistribuées' : ' a été redistribuée') + '.' : 'Absence enregistrée.';
        await logActivity(database(), me.id, 'absence', `${me.name} sera absent(e) du ${from} au ${to} (${moved} tâche(s) redistribuée(s))`);
    }
    catch (error) {
        redirect('/?view=me&error=' + encodeURIComponent(error instanceof z.ZodError ? 'Dates invalides.' : error instanceof Error ? error.message : 'Action impossible.'));
    }
    revalidatePath('/');
    redirect('/?view=me&info=' + encodeURIComponent(message));
}
export async function deleteMyAbsence(absenceId: string) {
    const me = await requireMember();
    const absence = await database().select().from(s.absences).where(eq(s.absences.id, z.string().min(1).max(100).parse(absenceId))).get();
    if (absence?.memberId !== me.id)
        throw new Error('Action impossible.');
    await removeAbsence(absence.id);
    await logActivity(database(), me.id, 'absence', `${me.name} a annulé une absence`);
    revalidatePath('/');
}
// Change le lien d'abonnement au calendrier (l'ancien cesse de fonctionner).
export async function regenerateCalendarLink() {
    const me = await requireMember();
    await database().update(s.members).set({ calendarToken: newToken() }).where(eq(s.members.id, me.id));
    revalidatePath('/');
}
