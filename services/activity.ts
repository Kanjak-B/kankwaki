import { desc } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { database } from '@/db';
import * as s from '@/db/schema';
import type { Tx } from '@/services/fairness';
type Writer = Pick<Tx, 'insert'>;
// Inscrit une ligne dans le journal. Ne doit jamais faire échouer l'action appelante.
export async function logActivity(db: Writer, actor: string, kind: string, message: string) {
    try {
        await db.insert(s.activity).values({ id: randomUUID(), at: new Date().toISOString(), actor, kind, message: message.slice(0, 300) });
    }
    catch (error) {
        console.error('Journal indisponible', error);
    }
}
export async function recentActivity(limit = 100) { return database().select().from(s.activity).orderBy(desc(s.activity.at)).limit(limit); }
