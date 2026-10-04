import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createHmac, timingSafeEqual, scryptSync, randomBytes } from 'node:crypto';
export function hashPassword(password: string) { const salt = randomBytes(16).toString('hex'); return salt + ':' + scryptSync(password, salt, 64).toString('hex'); }
export function verifyPassword(password: string, hash: string) {
    const [salt, value] = hash.split(':');
    if (!salt || !value)
        return false;
    const stored = Buffer.from(value, 'hex');
    const calculated = scryptSync(password, salt, 64);
    return stored.length === calculated.length && timingSafeEqual(stored, calculated);
}
function secret() {
    const value = process.env.AUTH_SECRET;
    if (!value || value.length < 32)
        throw new Error('AUTH_SECRET doit contenir au moins 32 caractères.');
    return value;
}
export async function createSession() { const payload = String(Date.now() + 8 * 60 * 60 * 1000); const signature = createHmac('sha256', secret()).update(payload).digest('hex'); (await cookies()).set('admin-session', payload + '.' + signature, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 8 * 60 * 60 }); }
export async function requireAdmin() {
    const cookie = (await cookies()).get('admin-session')?.value;
    if (!cookie)
        redirect('/admin/login');
    const [payload, sig] = cookie.split('.');
    const expected = createHmac('sha256', secret()).update(payload).digest('hex');
    const a = Buffer.from(sig || ''), b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b) || Number(payload) < Date.now() || !Number.isFinite(Number(payload)))
        redirect('/admin/login');
}
const MEMBER_TTL = 30 * 24 * 60 * 60;
function sign(value: string) { return createHmac('sha256', secret()).update(value).digest('hex'); }
export async function createMemberSession(memberId: string) {
    const payload = memberId + '.' + (Date.now() + MEMBER_TTL * 1000);
    (await cookies()).set('member-session', payload + '.' + sign(payload), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: MEMBER_TTL });
}
export async function currentMemberId() {
    const cookie = (await cookies()).get('member-session')?.value;
    if (!cookie)
        return null;
    const parts = cookie.split('.');
    if (parts.length !== 3)
        return null;
    const [memberId, expiry, sig] = parts;
    const a = Buffer.from(sig), b = Buffer.from(sign(memberId + '.' + expiry));
    if (a.length !== b.length || !timingSafeEqual(a, b) || !(Number(expiry) > Date.now()))
        return null;
    return memberId;
}
// Limite les essais de PIN par membre (mémoire du processus : protection de base).
const attempts = new Map<string, { count: number; until: number }>();
export function pinLocked(memberId: string) { const a = attempts.get(memberId); return !!a && a.count >= 5 && a.until > Date.now(); }
export function pinFailed(memberId: string) { const a = attempts.get(memberId); const count = a && a.until > Date.now() ? a.count + 1 : 1; attempts.set(memberId, { count, until: Date.now() + 10 * 60 * 1000 }); }
export function pinSucceeded(memberId: string) { attempts.delete(memberId); }
