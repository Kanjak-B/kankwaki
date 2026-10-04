import { cache } from 'react';
import { eq } from 'drizzle-orm';
import { database } from '@/db';
import * as s from '@/db/schema';
import { addDays, today } from '@/lib/dates';
import { currentMemberId } from '@/lib/auth';
import { entriesSince } from '@/services/stats';
import { ensureUsernames } from '@/services/usernames';
import { PALETTE } from '@/components/ui-bits';
import type { Person } from '@/components/task-card';
// Données communes aux pages publiques et à l'espace membre (mises en cache le temps d'une requête).
export const loadSite = cache(async () => {
    const db = database();
    const house = await db.select().from(s.houses).get();
    const current = today(house?.timezone || 'Africa/Johannesburg');
    let members = await db.select().from(s.members);
    if (members.some(m => !m.username)) {
        await ensureUsernames();
        members = await db.select().from(s.members);
    }
    const everyone = members.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    const people: Record<string, Person> = Object.fromEntries(everyone.map((p, i) => [p.id, { id: p.id, name: p.name, icon: p.icon, color: i % PALETTE }]));
    const meId = await currentMemberId();
    const self = everyone.find(p => p.id === meId && p.active);
    const entries = await entriesSince(addDays(current, -90));
    const planned = new Set((await db.select({ date: s.days.date }).from(s.days)).map(d => d.date));
    const active = everyone.filter(p => p.active);
    const mySkills = new Set(self ? (await db.select().from(s.skills).where(eq(s.skills.memberId, self.id))).map(r => r.taskId) : []);
    const pool = entries.filter(e => e.offered && !e.done && e.date >= current).sort((a, b) => a.date.localeCompare(b.date));
    return { house, current, everyone, active, people, self, entries, planned, pool, mySkills };
});
export type Site = Awaited<ReturnType<typeof loadSite>>;
