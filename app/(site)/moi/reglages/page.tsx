import { eq } from 'drizzle-orm';
import { headers } from 'next/headers';
import { GraduationCap, KeyRound, LogOut, Plane, RefreshCw, UserRound } from 'lucide-react';
import { database } from '@/db';
import * as s from '@/db/schema';
import { dayMonth } from '@/lib/dates';
import { loadSite } from '@/lib/site';
import { addMyAbsence, changeMyPin, deleteMyAbsence, memberLogout, regenerateCalendarLink, updateMyUsername } from '../../../member/actions';
import { ActionButton } from '@/components/action-buttons';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Réglages' };
export default async function SettingsPage({ searchParams }: {
    searchParams: Promise<{
        info?: string;
        error?: string;
    }>;
}) {
    const query = await searchParams;
    const { current, self } = await loadSite();
    const db = database();
    const tasks = await db.select().from(s.tasks);
    const skills = new Set((await db.select().from(s.skills).where(eq(s.skills.memberId, self!.id))).map(r => r.taskId));
    const known = tasks.filter(t => t.active && skills.has(t.id));
    const absences = (await db.select().from(s.absences).where(eq(s.absences.memberId, self!.id))).filter(a => a.endDate >= current).sort((a, b) => a.startDate.localeCompare(b.startDate));
    let token = self!.calendarToken;
    if (!token) {
        token = Array.from(crypto.getRandomValues(new Uint8Array(18)), b => b.toString(16).padStart(2, '0')).join('');
        await db.update(s.members).set({ calendarToken: token }).where(eq(s.members.id, self!.id));
    }
    const h = await headers();
    const calendarUrl = `${h.get('x-forwarded-proto') || 'http'}://${h.get('x-forwarded-host') || h.get('host')}/api/calendar/${token}.ics`;
    return <>
        {query.info && <p role="status" className="success">{query.info}</p>}
        {query.error && <p role="alert" className="notice">{query.error}</p>}
        <div className="settings-grid">
            <section className="card stack"><h2><UserRound size={18} className="inline-icon"/>Identifiant</h2><p className="muted tiny">C’est avec lui que tu te connectes. Choisis-en un facile à retenir.</p>
                <form action={updateMyUsername} className="stack"><div className="field"><label htmlFor="username">Identifiant de connexion</label><div className="input-prefix"><span>@</span><input id="username" name="username" defaultValue={self!.username ?? ''} maxLength={30} pattern="[a-z0-9][a-z0-9._\-]{2,29}" autoCapitalize="none" autoComplete="off" required/></div><p className="hint">3 à 30 caractères : lettres minuscules, chiffres, . _ -</p></div><button>Enregistrer</button></form></section>
            <section className="card stack"><h2><KeyRound size={18} className="inline-icon"/>Code secret</h2><p className="muted tiny">Pour le changer, entre d’abord l’actuel.</p>
                <form action={changeMyPin} className="stack"><div className="field"><label htmlFor="current">Code actuel</label><input id="current" name="current" type="password" inputMode="numeric" autoComplete="current-password" required/></div><div className="inline-form"><div className="field"><label htmlFor="next">Nouveau code</label><input id="next" name="next" type="password" inputMode="numeric" pattern="\d{4,6}" autoComplete="new-password" required/></div><div className="field"><label htmlFor="confirm">Confirmer</label><input id="confirm" name="confirm" type="password" inputMode="numeric" pattern="\d{4,6}" autoComplete="new-password" required/></div></div><button>Changer le code</button></form></section>
            <section className="card stack"><h2><Plane size={18} className="inline-icon"/>Mes absences</h2><p className="muted tiny">Tes tâches sur la période sont redistribuées équitablement aux autres.</p>
                <form action={addMyAbsence} className="inline-form"><div className="field"><label htmlFor="from">Du</label><input id="from" type="date" name="from" min={current} defaultValue={current} required/></div><div className="field"><label htmlFor="to">Au</label><input id="to" type="date" name="to" min={current} defaultValue={current} required/></div><button>Déclarer</button></form>
                {absences.map(a => <div className="absence" key={a.id}><span>{dayMonth(a.startDate)}{a.endDate !== a.startDate && ` → ${dayMonth(a.endDate)}`}</span><ActionButton className="pill" run={deleteMyAbsence.bind(null, a.id)} confirmMessage="Annuler cette absence ?">Annuler</ActionButton></div>)}</section>
            <section className="card stack"><h2>Mon calendrier</h2><p className="muted tiny">Abonne-toi : tes tâches apparaissent dans Google Agenda, Apple Calendar ou Outlook et se mettent à jour toutes seules.</p>
                <div className="field"><label htmlFor="cal">Lien d’abonnement</label><input id="cal" readOnly value={calendarUrl}/></div>
                <div className="row-actions"><a className="pill pill-solid" href={calendarUrl.replace(/^https?:/, 'webcal:')}>S’abonner</a><ActionButton className="pill" run={regenerateCalendarLink} confirmMessage="Générer un nouveau lien ? L’ancien cessera de fonctionner."><RefreshCw size={14}/>Nouveau lien</ActionButton></div><p className="muted tiny">Ce lien est privé : ne le partage pas.</p></section>
            <section className="card stack"><h2><GraduationCap size={18} className="inline-icon"/>Ce que je sais faire</h2><p className="muted tiny">Tu ne reçois et ne peux reprendre que ces tâches. Pour en changer, demande à l’administrateur.</p>
                {known.length ? <ul className="tag-list">{known.map(t => <li key={t.id} className="tag">{t.name}</li>)}</ul> : <p className="rest">Aucune compétence enregistrée pour l’instant.</p>}</section>
            <section className="card stack"><h2>Session</h2><form action={memberLogout}><button className="pill wide" type="submit"><LogOut size={15}/>Me déconnecter</button></form></section>
        </div>
    </>;
}
