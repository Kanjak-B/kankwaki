import { existsSync } from 'node:fs';
if (existsSync('.env.local'))
    process.loadEnvFile('.env.local');
import { defineConfig } from 'drizzle-kit';
export default defineConfig({ schema: './db/schema.ts', out: './db/migrations', dialect: 'turso', dbCredentials: { url: process.env.TURSO_DATABASE_URL || 'file:local.db', authToken: process.env.TURSO_AUTH_TOKEN } });
