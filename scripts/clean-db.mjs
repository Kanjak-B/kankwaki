// Nettoyage de la base Kankwaki.
//   pnpm db:clean              → aperçu (ne supprime rien)
//   pnpm db:clean --yes        → supprime le planning, les absences, le journal et les blocages de connexion
//   pnpm db:clean --all --yes  → supprime aussi membres, tâches et configuration (garde la maison et l'administrateur)
// Une base distante (Turso) exige en plus --remote.
import { createClient } from '@libsql/client';

const args = new Set(process.argv.slice(2));
const all = args.has('--all'), yes = args.has('--yes'), remote = args.has('--remote');
const url = process.env.TURSO_DATABASE_URL || 'file:local.db';
if (!url.startsWith('file:') && !remote) {
    console.error(`Base distante détectée (${url.replace(/\/\/.*@/, '//')}).\nAjoutez --remote pour confirmer que vous voulez bien la nettoyer.`);
    process.exit(1);
}
const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
// Ordre imposé par les clés étrangères (enfants d'abord).
const planning = ['assignments', 'days', 'absences', 'activity', 'throttle'];
const everything = [...planning, 'fixed', 'occurrences', 'tasks', 'members', 'configs'];
const existingTables = new Set((await client.execute("select name from sqlite_master where type = 'table'")).rows.map(row => String(row.name)));
const requestedTables = all ? everything : planning;
const tables = requestedTables.filter(table => existingTables.has(table));
for (const table of requestedTables.filter(table => !existingTables.has(table))) {
    console.log(`  ${table.padEnd(12)} absente (ignorée)`);
}
const counts = {};
for (const table of tables) counts[table] = Number((await client.execute(`select count(*) n from ${table}`)).rows[0].n);
console.log(`Base : ${url}\nMode : ${all ? 'complet (planning + membres + tâches + configuration)' : 'planning uniquement'}\n`);
for (const [table, n] of Object.entries(counts)) console.log(`  ${table.padEnd(12)} ${n} ligne(s)`);
if (!yes) {
    console.log('\nAperçu seulement. Relancez avec --yes pour supprimer.');
    client.close();
    process.exit(0);
}
await client.batch([
    ...tables.map(table => `delete from ${table}`),
    ...(all || !existingTables.has('configs') ? [] : ['update configs set active = 0']),
], 'write');
console.log(all ? '\nBase nettoyée (la maison et l’administrateur sont conservés).' : '\nPlanning nettoyé. Membres, tâches et configuration conservés ; le planning peut être redémarré depuis l’administration.');
client.close();
