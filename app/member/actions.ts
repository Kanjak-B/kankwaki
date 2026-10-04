'use server';
import { eq } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { database } from '@/db';
import * as s from '@/db/schema';
import { createMemberSession, pinFailed, pinLocked, pinSucceeded, verifyPassword } from '@/lib/auth';
export async function memberLogin(form: FormData) {
    const memberId = String(form.get('memberId') || ''), pin = String(form.get('pin') || '');
    if (pinLocked(memberId))
        redirect('/?view=me&error=locked');
    const member = await database().select().from(s.members).where(eq(s.members.id, memberId)).get();
    if (!member?.active || !member.pinHash || !verifyPassword(pin, member.pinHash)) {
        pinFailed(memberId);
        redirect('/?view=me&error=1');
    }
    pinSucceeded(memberId);
    await createMemberSession(member.id);
    redirect('/?view=me');
}
export async function memberLogout() { (await cookies()).delete('member-session'); redirect('/'); }
