import { and, eq, isNull, ne } from 'drizzle-orm';
import { database } from '@/db';
import * as s from '@/db/schema';
import { slugifyName } from '@/lib/username';
import type { Tx } from '@/services/fairness';
type Reader = Pick<Tx, 'select'>;
// Premier identifiant libre à partir d'une base (alice, alice2, alice3…).
export async function uniqueUsername(db: Reader, base: string, ignoreId?: string) {
    for (let i = 1; i < 1000; i++) {
        const candidate = i === 1 ? base : base + i;
        const taken = await db.select({ id: s.members.id }).from(s.members).where(ignoreId ? and(eq(s.members.username, candidate), ne(s.members.id, ignoreId)) : eq(s.members.username, candidate)).get();
        if (!taken)
            return candidate;
    }
    throw new Error('Impossible de générer un identifiant libre.');
}
export async function isUsernameTaken(db: Reader, username: string, ignoreId?: string) {
    const row = await db.select({ id: s.members.id }).from(s.members).where(ignoreId ? and(eq(s.members.username, username), ne(s.members.id, ignoreId)) : eq(s.members.username, username)).get();
    return !!row;
}
// Donne un identifiant aux membres qui n'en ont pas encore (données d'avant cette fonctionnalité).
export async function ensureUsernames() {
    const db = database();
    const missing = await db.select().from(s.members).where(isNull(s.members.username));
    for (const m of missing)
        await db.update(s.members).set({ username: await uniqueUsername(db, slugifyName(m.name), m.id) }).where(eq(s.members.id, m.id));
    return missing.length;
}
