import { createClient } from '@libsql/client';
import { scryptSync,randomBytes } from 'node:crypto';
const username=process.env.ADMIN_USERNAME,password=process.env.ADMIN_PASSWORD;
if(!username || !password || password.length<12) throw new Error('Définissez ADMIN_USERNAME et ADMIN_PASSWORD (12 caractères minimum).');
if(!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length<32) throw new Error('Définissez AUTH_SECRET (32 caractères minimum).');
new Intl.DateTimeFormat('fr',{timeZone:process.env.HOUSE_TIMEZONE||'Africa/Johannesburg'});
const client=createClient({url:process.env.TURSO_DATABASE_URL||'file:local.db',authToken:process.env.TURSO_AUTH_TOKEN});
const salt=randomBytes(16).toString('hex'),hash=salt+':'+scryptSync(password,salt,64).toString('hex');
await client.batch([{sql:'INSERT INTO houses (id,name,timezone) VALUES (?,?,?) ON CONFLICT(id) DO NOTHING',args:['home','Notre maison',process.env.HOUSE_TIMEZONE||'Africa/Johannesburg']},{sql:'INSERT INTO admins (id,username,password_hash) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET username=excluded.username,password_hash=excluded.password_hash',args:['admin',username,hash]}],'write');
client.close(); console.log('Maison et administrateur initialisés.');

