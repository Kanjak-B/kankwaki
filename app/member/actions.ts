'use server';
import { eq } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { database } from '@/db';
import * as s from '@/db/schema';
import { createMemberSession, currentMemberId, pinFailed, pinLocked, pinSucceeded, verifyPassword } from '@/lib/auth';
import { today } from '@/lib/dates';
import { declareAbsence, removeAbsence } from '@/services/admin';
export async function memberLogin(form: FormData) {
    const memberId = String(form.get('memberId') || ''), pin = String(form.get('pin') || '');
    if (pinLocked(memberId))
        redirect('/?view=me&error=locked');
    const db = database();
    const member = await db.select().from(s.members).where(eq(s.members.id, memberId)).get();
    if (!member?.active || !member.pinHash || !verifyPassword(pin, member.pinHash)) {
        pinFailed(memberId);
        redirect('/?view=me&error=1');
    }
    pinSucceeded(memberId);
    if (!member.calendarToken)
        await db.update(s.members).set({ calendarToken: randomBytes(18).toString('hex') }).where(eq(s.members.id, member.id));
    await createMemberSession(member.id);
    redirect('/?view=me');
}
export async function memberLogout() { (await cookies()).delete('member-session'); redirect('/'); }
async function requireMember() {
    const id = await currentMemberId();
    const member = id ? await database().select().from(s.members).where(eq(s.members.id, id)).get() : undefined;
    if (!member?.active)
        throw new Error('Connectez-vous pour continuer.');
    return member;
}
async function houseToday() { return today((await database().select().from(s.houses).get())?.timezone || 'Africa/Johannesburg'); }
async function loadAssignment(id: string) {
    const db = database();
    const a = await db.select().from(s.assignments).where(eq(s.assignments.id, id)).get();
    if (!a)
        throw new Error('Tâche introuvable.');
    const day = await db.select().from(s.days).where(eq(s.days.id, a.dayId)).get();
    return { a, date: day!.date };
}
// Coche / décoche une tâche (uniquement la sienne, jamais dans le futur).
export async function toggleDone(id: string) {
    const me = await requireMember(), { a, date } = await loadAssignment(id);
    if (a.memberId !== me.id)
        throw new Error('Cette tâche n’est pas la vôtre.');
    if (date > await houseToday())
        throw new Error('Cette journée n’a pas encore commencé.');
    await database().update(s.assignments).set({ doneAt: a.doneAt ? null : new Date().toISOString(), offered: false, updatedAt: new Date().toISOString() }).where(eq(s.assignments.id, id));
    revalidatePath('/');
}
// « Passer la main » : la tâche rejoint la liste à reprendre.
export async function offerTask(id: string) {
    const me = await requireMember(), { a, date } = await loadAssignment(id);
    if (a.memberId !== me.id || a.doneAt)
        throw new Error('Action impossible.');
    if (date < await houseToday())
        throw new Error('Cette journée est passée.');
    await database().update(s.assignments).set({ offered: !a.offered, updatedAt: new Date().toISOString() }).where(eq(s.assignments.id, id));
    revalidatePath('/');
}
// Reprend une tâche proposée par quelqu'un d'autre.
export async function takeTask(id: string) {
    const me = await requireMember(), { a } = await loadAssignment(id);
    if (!a.offered || a.doneAt)
        throw new Error('Cette tâche n’est plus disponible.');
    await database().update(s.assignments).set({ memberId: me.id, offered: false, updatedAt: new Date().toISOString() }).where(eq(s.assignments.id, id));
    revalidatePath('/');
}
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide.');
export async function addMyAbsence(form: FormData) {
    const me = await requireMember();
    let message = '';
    try {
        const moved = await declareAbsence(me.id, date.parse(form.get('from')), date.parse(form.get('to')));
        message = moved ? moved + ' tâche' + (moved > 1 ? 's ont été redistribuées' : ' a été redistribuée') + '.' : 'Absence enregistrée.';
    }
    catch (error) {
        redirect('/?view=me&error=' + encodeURIComponent(error instanceof z.ZodError ? 'Dates invalides.' : error instanceof Error ? error.message : 'Action impossible.'));
    }
    revalidatePath('/');
    redirect('/?view=me&info=' + encodeURIComponent(message));
}
export async function deleteMyAbsence(id: string) {
    const me = await requireMember();
    const absence = await database().select().from(s.absences).where(eq(s.absences.id, id)).get();
    if (absence?.memberId !== me.id)
        throw new Error('Action impossible.');
    await removeAbsence(id);
    revalidatePath('/');
}
