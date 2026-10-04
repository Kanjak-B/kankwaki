import { eq } from 'drizzle-orm';
import { database } from '@/db';
import * as s from '@/db/schema';
// Limitation des essais, persistée en base (fonctionne aussi en serverless).
const MAX_FAILURES = 5, WINDOW_MS = 10 * 60 * 1000;
export async function isLocked(key: string) {
    const row = await database().select().from(s.throttle).where(eq(s.throttle.key, key)).get();
    return !!row && row.count >= MAX_FAILURES && row.until > new Date().toISOString();
}
export async function registerFailure(key: string) {
    const db = database(), now = new Date();
    const row = await db.select().from(s.throttle).where(eq(s.throttle.key, key)).get();
    const count = row && row.until > now.toISOString() ? row.count + 1 : 1;
    const until = new Date(now.getTime() + WINDOW_MS).toISOString();
    await db.insert(s.throttle).values({ key, count, until }).onConflictDoUpdate({ target: s.throttle.key, set: { count, until } });
}
export async function clearFailures(key: string) { await database().delete(s.throttle).where(eq(s.throttle.key, key)); }
