'use server';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { database } from '@/db';
import * as s from '@/db/schema';
import { createSession, hashPassword, requireAdmin, verifyPasswordOrDummy } from '@/lib/auth';
import { generatePlanning } from '@/services/planning';
import { autoFixed, declareAbsence, removeAbsence, removeMember, removeTask, reshuffle } from '@/services/admin';
import { assertCoverage, assertNoStranded, syncFuture, syncFutureTx, type SyncResult } from '@/services/sync';
import { ensureSkills, skillMap } from '@/services/fairness';
import { logActivity } from '@/services/activity';
import { clearFailures, isLocked, registerFailure } from '@/services/throttle';
import { isMemberIcon } from '@/components/icons';
import { slugifyName, validateUsername } from '@/lib/username';
import { isUsernameTaken, uniqueUsername } from '@/services/usernames';
import { startOfWeek } from '@/lib/dates';
const name = z.string().trim().min(1, 'Le nom est obligatoire.').max(100, 'Le nom est trop long.');
const id = z.string().trim().min(1).max(100);
const civilDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide.').refine(v => new Date(v + 'T12:00:00Z').toISOString().slice(0, 10) === v, 'Date invalide.');
const pinSchema = z.string().regex(/^\d{4,6}$/, 'Le code doit contenir 4 à 6 chiffres.');
export async function login(form: FormData) {
    const username = String(form.get('username') || '').trim().slice(0, 64), key = 'admin:' + username.toLowerCase();
    if (await isLocked(key))
        redirect('/admin/login?error=locked');
    const admin = await database().select().from(s.admins).where(eq(s.admins.username, username)).get();
    if (!verifyPasswordOrDummy(String(form.get('password') || ''), admin?.passwordHash)) {
        await registerFailure(key);
        redirect('/admin/login?error=1');
    }
    await clearFailures(key);
    await createSession();
    await logActivity(database(), 'admin', 'login', 'Connexion administrateur');
    redirect('/admin');
}
export async function logout() { (await cookies()).delete('admin-session'); redirect('/'); }
const describe = (r: SyncResult) => [r.added && r.added + ' créneau(x) ajouté(s)', r.removed && r.removed + ' retiré(s)', r.moved && r.moved + ' redistribué(s)', r.unplaced && r.unplaced + ' sans personne de qualifié'].filter(Boolean).join(', ');
export async function mutate(form: FormData) {
    await requireAdmin();
    const db = database();
    const kind = String(form.get('kind'));
    const remove = form.get('intent') === 'delete';
    let section = 'settings';
    let selectedDate = '';
    let info = '';
    let focus = '';
    try {
        const timestamp = new Date().toISOString();
        if (kind === 'member' && remove) {
            section = 'members';
            const memberId = id.parse(form.get('id'));
            const who = (await db.select().from(s.members).where(eq(s.members.id, memberId)).get())?.name ?? 'Membre';
            const { outcome, moved } = await removeMember(memberId);
            info = (outcome === 'deleted' ? 'Membre supprimé.' : 'Membre désactivé (son historique est conservé).') + (moved ? ` ${moved} tâche(s) à venir redistribuée(s).` : '');
            await logActivity(db, 'admin', 'member', `${who} ${outcome === 'deleted' ? 'supprimé(e)' : 'désactivé(e)'}`);
        }
        else if (kind === 'task' && remove) {
            section = 'tasks';
            const taskId = id.parse(form.get('id'));
            const label = (await db.select().from(s.tasks).where(eq(s.tasks.id, taskId)).get())?.name ?? 'Tâche';
            const outcome = await removeTask(taskId);
            info = outcome === 'deleted' ? 'Tâche supprimée.' : 'Tâche désactivée (son historique est conservé). Les occurrences à venir ont été retirées.';
            await logActivity(db, 'admin', 'task', `Tâche « ${label} » ${outcome === 'deleted' ? 'supprimée' : 'désactivée'}`);
        }
        else if (kind === 'toggleActive') {
            const target = z.enum(['member', 'task']).parse(form.get('target')), rowId = id.parse(form.get('id'));
            section = target === 'member' ? 'members' : 'tasks';
            focus = rowId;
            const row = target === 'member' ? await db.select().from(s.members).where(eq(s.members.id, rowId)).get() : await db.select().from(s.tasks).where(eq(s.tasks.id, rowId)).get();
            if (!row)
                throw new Error('Élément introuvable.');
            const next = !row.active;
            const sync = await db.transaction(async (tx) => {
                if (target === 'member') {
                    if (!next && (await tx.select().from(s.members).where(eq(s.members.active, true))).length <= 1)
                        throw new Error('Gardez au moins un membre actif.');
                    await tx.update(s.members).set({ active: next, ...(next ? {} : { pinHash: null }), updatedAt: new Date().toISOString() }).where(eq(s.members.id, rowId));
                }
                else
                    await tx.update(s.tasks).set({ active: next, updatedAt: new Date().toISOString() }).where(eq(s.tasks.id, rowId));
                await assertCoverage(tx);
                const result = await syncFutureTx(tx);
                if (target === 'member' && !next)
                    await assertNoStranded(tx, rowId);
                return result;
            });
            info = `${row.name} ${next ? 'réactivé(e)' : 'désactivé(e)'}.` + (describe(sync) ? ` Planning à venir mis à jour : ${describe(sync)}.` : '');
            await logActivity(db, 'admin', target, `${row.name} ${next ? 'réactivé(e)' : 'désactivé(e)'}`);
        }
        else if (kind === 'absence') {
            section = 'members';
            const memberId = id.parse(form.get('memberId'));
            focus = memberId;
            const moved = await declareAbsence(memberId, civilDate.parse(form.get('from')), civilDate.parse(form.get('to')));
            info = moved ? `Absence enregistrée, ${moved} tâche(s) redistribuée(s).` : 'Absence enregistrée.';
            const who = (await db.select().from(s.members).where(eq(s.members.id, memberId)).get())?.name;
            await logActivity(db, 'admin', 'absence', `Absence de ${who} du ${form.get('from')} au ${form.get('to')} (${moved} tâche(s) redistribuée(s))`);
        }
        else if (kind === 'deleteAbsence') {
            section = 'members';
            await removeAbsence(id.parse(form.get('id')));
            focus = String(form.get('edit') || '').slice(0, 100);
            info = 'Absence supprimée.';
        }
        else if (kind === 'autoFixed') {
            info = (await autoFixed()) + ' occurrences réparties automatiquement et enregistrées.';
            await logActivity(db, 'admin', 'config', 'Répartition de référence générée automatiquement');
        }
        else if (kind === 'shuffle') {
            section = 'planning';
            const from = civilDate.parse(form.get('from')), to = civilDate.parse(form.get('to'));
            if (to < from)
                throw new Error('Période invalide.');
            selectedDate = from;
            const changed = await reshuffle(from, to);
            info = changed + ' tâches redistribuées équitablement.';
            await logActivity(db, 'admin', 'planning', `Redistribution du ${from} au ${to} (${changed} tâches)`);
        }
        else if (kind === 'member') {
            section = 'members';
            const existingId = String(form.get('id') || '');
            const existing = existingId ? await db.select().from(s.members).where(eq(s.members.id, existingId)).get() : undefined;
            if (existingId && !existing)
                throw new Error('Membre introuvable.');
            const memberId = existing?.id ?? randomUUID();
            const active = form.get('active') === 'on';
            const icon = String(form.get('icon') || '');
            const values: { name: string; username: string; icon: string | null; active: boolean; updatedAt: string; pinHash?: string | null } = { name: name.parse(form.get('name')), username: '', icon: isMemberIcon(icon) ? icon : null, active, updatedAt: timestamp };
            const typedUsername = String(form.get('username') || '').trim();
            if (typedUsername) {
                values.username = validateUsername(typedUsername);
                if (await isUsernameTaken(db, values.username, existing?.id))
                    throw new Error('Cet identifiant est déjà pris.');
            }
            else
                values.username = existing?.username || await uniqueUsername(db, slugifyName(values.name), existing?.id);
            const pin = String(form.get('pin') || '').trim();
            if (form.get('clearPin') === 'on' || !active)
                values.pinHash = null;
            else if (pin)
                values.pinHash = hashPassword(pinSchema.parse(pin));
            const known = new Set(form.getAll('skill').map(String));
            const sync = await db.transaction(async (tx) => {
                if (existing?.active && !active && (await tx.select().from(s.members).where(eq(s.members.active, true))).length <= 1)
                    throw new Error('Gardez au moins un membre actif.');
                await ensureSkills(tx);
                await tx.insert(s.members).values({ id: memberId, houseId: 'home', createdAt: timestamp, ...values }).onConflictDoUpdate({ target: s.members.id, set: values });
                const taskIds = (await tx.select({ id: s.tasks.id }).from(s.tasks)).map(t => t.id).filter(tid => known.has(tid));
                await tx.delete(s.skills).where(eq(s.skills.memberId, memberId));
                if (taskIds.length)
                    await tx.insert(s.skills).values(taskIds.map(taskId => ({ memberId, taskId })));
                await assertCoverage(tx);
                const result = await syncFutureTx(tx);
                if (!active)
                    await assertNoStranded(tx, memberId);
                return result;
            });
            focus = existing ? memberId : '';
            const extra = describe(sync);
            info = (existing ? 'Membre enregistré.' : 'Membre ajouté.') + (extra ? ` Planning à venir mis à jour : ${extra}.` : '');
            await logActivity(db, 'admin', 'member', `${existing ? 'Modification de' : 'Ajout de'} ${values.name}${existing && existing.active !== active ? (active ? ' (réactivé)' : ' (désactivé)') : ''}`);
        }
        else if (kind === 'task') {
            section = 'tasks';
            const existingId = String(form.get('id') || '');
            const existing = existingId ? await db.select().from(s.tasks).where(eq(s.tasks.id, existingId)).get() : undefined;
            if (existingId && !existing)
                throw new Error('Tâche introuvable.');
            const taskId = existing?.id ?? randomUUID();
            const count = z.coerce.number().int().min(1, 'Au moins 1 occurrence par jour.').max(24, '24 occurrences maximum.').parse(form.get('count'));
            const taskName = name.parse(form.get('name'));
            const weight = z.coerce.number().int().min(1, 'Difficulté de 1 à 5.').max(5, 'Difficulté de 1 à 5.').parse(form.get('weight') || 1);
            const active = form.get('active') === 'on';
            const labels = String(form.get('labels') || '').split(',').map(v => v.trim().slice(0, 80));
            const knownBy = new Set(form.getAll('knownBy').map(String));
            const sync = await db.transaction(async (tx) => {
                await ensureSkills(tx);
                await tx.insert(s.tasks).values({ id: taskId, houseId: 'home', name: taskName, occurrencesPerDay: count, weight, active, createdAt: timestamp, updatedAt: timestamp }).onConflictDoUpdate({ target: s.tasks.id, set: { name: taskName, occurrencesPerDay: count, weight, active, updatedAt: timestamp } });
                for (let i = 1; i <= count; i++)
                    await tx.insert(s.occurrences).values({ id: taskId + ':' + i, taskId, position: i, label: labels[i - 1] || '#' + i }).onConflictDoUpdate({ target: s.occurrences.id, set: { label: labels[i - 1] || '#' + i } });
                const memberIds = (await tx.select({ id: s.members.id }).from(s.members)).map(m => m.id).filter(mid => knownBy.has(mid));
                await tx.delete(s.skills).where(eq(s.skills.taskId, taskId));
                if (memberIds.length)
                    await tx.insert(s.skills).values(memberIds.map(memberId => ({ memberId, taskId })));
                await assertCoverage(tx);
                return syncFutureTx(tx);
            });
            focus = existing ? taskId : '';
            const extra = describe(sync);
            info = (existing ? 'Tâche enregistrée.' : 'Tâche ajoutée.') + (extra ? ` Planning à venir mis à jour : ${extra}.` : '');
            await logActivity(db, 'admin', 'task', `${existing ? 'Modification de' : 'Ajout de'} la tâche « ${taskName} »`);
        }
        else if (kind === 'settings') {
            const startDate = civilDate.parse(form.get('startDate'));
            const generationDays = z.coerce.number().int().min(1, 'Au moins 1 jour par bloc.').max(365, '365 jours maximum.').parse(form.get('generationDays'));
            const mode = z.enum(['FIXED', 'RANDOM']).parse(form.get('mode'));
            const timezone = z.string().trim().min(1).max(64).parse(form.get('timezone'));
            try {
                new Intl.DateTimeFormat('fr', { timeZone: timezone });
            }
            catch {
                throw new Error('Fuseau horaire invalide.');
            }
            await db.transaction(async (tx) => {
                const current = await tx.select().from(s.configs).get();
                await tx.insert(s.configs).values({ id: 'config', startDate, generationDays, mode, active: false }).onConflictDoUpdate({ target: s.configs.id, set: { startDate: current?.active ? current.startDate : startDate, generationDays, mode } });
                await tx.update(s.houses).set({ timezone }).where(eq(s.houses.id, 'home'));
                const people = await tx.select().from(s.members).where(eq(s.members.active, true));
                const occurrences = await tx.select().from(s.occurrences);
                const skills = await skillMap(tx);
                for (const o of occurrences) {
                    const member = String(form.get('fixed:' + o.id) || '');
                    if (member) {
                        if (!people.some(p => p.id === member))
                            throw new Error('Membre inactif ou invalide.');
                        if (!skills.get(o.taskId)?.has(member))
                            throw new Error(`${people.find(p => p.id === member)?.name} ne sait pas faire cette tâche : choisissez un autre responsable.`);
                        await tx.insert(s.fixed).values({ occurrenceId: o.id, memberId: member }).onConflictDoUpdate({ target: s.fixed.occurrenceId, set: { memberId: member } });
                    }
                    else
                        await tx.delete(s.fixed).where(eq(s.fixed.occurrenceId, o.id));
                }
            });
            await logActivity(db, 'admin', 'config', `Configuration enregistrée (mode ${mode === 'FIXED' ? 'fixe' : 'aléatoire'}, blocs de ${generationDays} jours)`);
        }
        else if (kind === 'start') {
            const generated = await generatePlanning(true);
            info = `Planning démarré : ${generated} jours générés.`;
            await logActivity(db, 'admin', 'planning', `Planning démarré (${generated} jours)`);
        }
        else if (kind === 'extend') {
            section = 'overview';
            const generated = await generatePlanning(false, true);
            info = generated ? `${generated} jours ajoutés au planning.` : 'Rien à ajouter.';
            await logActivity(db, 'admin', 'planning', `Planning prolongé de ${generated} jours`);
        }
        else if (kind === 'sync') {
            section = 'overview';
            const result = await syncFuture();
            info = describe(result) ? `Planning à venir synchronisé : ${describe(result)}.` : 'Le planning à venir est déjà à jour.';
            await logActivity(db, 'admin', 'planning', 'Synchronisation du planning à venir');
        }
        else if (kind === 'assignment') {
            section = 'planning';
            const assignmentId = id.parse(form.get('id'));
            const memberId = id.parse(form.get('memberId'));
            const member = await db.select().from(s.members).where(eq(s.members.id, memberId)).get();
            if (!member?.active)
                throw new Error('Choisissez un membre actif.');
            const assignment = await db.select().from(s.assignments).where(eq(s.assignments.id, assignmentId)).get();
            if (!assignment)
                throw new Error('Cette assignation est introuvable.');
            const occurrence = await db.select().from(s.occurrences).where(eq(s.occurrences.id, assignment.occurrenceId)).get();
            const skills = await db.transaction(tx => skillMap(tx));
            if (!occurrence || !skills.get(occurrence.taskId)?.has(memberId))
                throw new Error(`${member.name} ne sait pas faire « ${assignment.taskName} ».`);
            const day = await db.select().from(s.days).where(eq(s.days.id, assignment.dayId)).get();
            selectedDate = day?.date || '';
            if (assignment.memberId !== memberId) {
                await db.update(s.assignments).set({ memberId, offered: false, updatedAt: timestamp }).where(eq(s.assignments.id, assignmentId));
                await logActivity(db, 'admin', 'assign', `${assignment.taskName} (${assignment.label}) du ${selectedDate} réassigné à ${member.name}`);
            }
        }
        else
            throw new Error('Action invalide.');
    }
    catch (error) {
        const message = error instanceof z.ZodError ? error.issues[0].message : error instanceof Error ? error.message : 'Action impossible.';
        redirect('/admin/' + section + '?error=' + encodeURIComponent(message) + (String(form.get('id') || '') ? '&edit=' + encodeURIComponent(String(form.get('id')).slice(0, 100)) : '&new=1'));
    }
    revalidatePath('/', 'layout');
    redirect('/admin/' + section + '?saved=1' + (info ? '&info=' + encodeURIComponent(info) : '') + (selectedDate ? '&week=' + startOfWeek(selectedDate) : '') + (focus ? '&edit=' + encodeURIComponent(focus) : ''));
}
