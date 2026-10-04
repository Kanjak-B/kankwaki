import { eq } from 'drizzle-orm';
import { database } from '@/db';
import * as s from '@/db/schema';
import { addDays, today } from '@/lib/dates';
import { entriesSince } from '@/services/stats';
export const dynamic = 'force-dynamic';
const escape = (v: string) => v.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const compact = (date: string) => date.replaceAll('-', '');
// Flux iCalendar personnel : s'abonner depuis Google Agenda, Apple Calendar, Outlook…
export async function GET(_request: Request, { params }: {
    params: Promise<{
        token: string;
    }>;
}) {
    const token = (await params).token.replace(/\.ics$/, '');
    if (!/^[a-f0-9]{20,64}$/.test(token))
        return new Response('Introuvable', { status: 404 });
    const db = database();
    const member = await db.select().from(s.members).where(eq(s.members.calendarToken, token)).get();
    if (!member?.active)
        return new Response('Introuvable', { status: 404 });
    const house = await db.select().from(s.houses).get();
    const current = today(house?.timezone || 'Africa/Johannesburg');
    const mine = (await entriesSince(addDays(current, -30))).filter(e => e.memberId === member.id);
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kankwaki//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + escape('Kankwaki · ' + member.name), 'X-PUBLISHED-TTL:PT1H', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H'];
    for (const e of mine)
        lines.push('BEGIN:VEVENT', 'UID:' + e.id + '@kankwaki', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + compact(e.date), 'DTEND;VALUE=DATE:' + compact(addDays(e.date, 1)), 'SUMMARY:' + escape((e.done ? '(fait) ' : '') + e.taskName + (e.label.startsWith('#') ? '' : ' (' + e.label + ')')), 'DESCRIPTION:' + escape(e.weight + ' point' + (e.weight > 1 ? 's' : '')), 'TRANSP:TRANSPARENT', 'END:VEVENT');
    lines.push('END:VCALENDAR');
    return new Response(lines.join('\r\n') + '\r\n', { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': 'inline; filename="kankwaki.ics"' } });
}
