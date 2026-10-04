import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import * as schema from './schema';
let client: ReturnType<typeof createClient> | undefined;
let instance: ReturnType<typeof drizzle<typeof schema>> | undefined;
export function database() {
    if (!instance) {
        if (process.env.NODE_ENV === 'production' && !process.env.TURSO_DATABASE_URL)
            throw new Error('TURSO_DATABASE_URL est requis en production.');
        client = createClient({ url: process.env.TURSO_DATABASE_URL || 'file:local.db', authToken: process.env.TURSO_AUTH_TOKEN });
        instance = drizzle(client, { schema });
    }
    return instance;
}
export function closeDatabase() { client?.close(); client = undefined; instance = undefined; }
