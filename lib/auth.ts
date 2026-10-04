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
// Hash factice : vérifier un mot de passe même si le compte n'existe pas (temps de réponse constant).
const DUMMY_HASH = 'a'.repeat(32) + ':' + 'b'.repeat(128);
export function verifyPasswordOrDummy(password: string, hash: string | undefined) { const ok = verifyPassword(password, hash ?? DUMMY_HASH); return !!hash && ok; }
export async function isAdmin() {
    const cookie = (await cookies()).get('admin-session')?.value;
    if (!cookie)
        return false;
    const [payload, sig] = cookie.split('.');
    if (!payload || !sig)
        return false;
    const a = Buffer.from(sig), b = Buffer.from(sign(payload));
    return a.length === b.length && timingSafeEqual(a, b) && Number(payload) > Date.now();
}
