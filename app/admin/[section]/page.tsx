import Link from 'next/link';
import { database } from '@/db';
import * as s from '@/db/schema';
import { requireAdmin } from '@/lib/auth';
import { mutate, logout } from '../actions';
import { displayDate, today } from '@/lib/dates';
import { asc } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/button';
export default async function Section({ params, searchParams }: {
    params: Promise<{
        section: string;
    }>;
    searchParams: Promise<{
        date?: string;
        error?: string;
        saved?: string;
    }>;
}) {
    await requireAdmin();
    const { section } = await params;
    if (!['members', 'tasks', 'planning', 'settings'].includes(section))
        notFound();
    const query = await searchParams;
    const db = database();
    const [people, tasks, occurrences, config, references, days, assignments, house] = await Promise.all([db.select().from(s.members), db.select().from(s.tasks), db.select().from(s.occurrences), db.select().from(s.configs).get(), db.select().from(s.fixed), db.select().from(s.days).orderBy(asc(s.days.date)), db.select().from(s.assignments), db.select().from(s.houses).get()]);
    const titles: Record<string, string> = { members: 'Les membres de la maison', tasks: 'Les tâches du quotidien', planning: 'Le calendrier de la maison', settings: 'Les règles du planning' };
    const selected = days.find(d => d.date === query.date) || days.find(d => d.date === today(house?.timezone || 'Africa/Johannesburg')) || days[0];
    return <main className="shell"><header><Link className="brand" href="/">⌂ Kankwaki</Link><form action={logout}><button className="secondary">Déconnexion</button></form></header><nav>{Object.entries(titles).map(([key]) => <Link key={key} aria-current={section === key ? 'page' : undefined} href={'/admin/' + key}>{({ members: 'Membres', tasks: 'Tâches', planning: 'Planning', settings: 'Configuration' })[key as 'members']}</Link>)}</nav><p className="eyebrow">ESPACE ADMINISTRATEUR</p><h1>{titles[section]}</h1>{query.error && <p role="alert" className="notice">{query.error}</p>}{query.saved && <p role="status" className="success">Modifications enregistrées.</p>}
 {section === 'members' && <div className="grid">{[...people, { id: '', name: '', active: true }].map(p => <form className="panel stack" action={mutate} key={p.id}><input type="hidden" name="kind" value="member"/><input type="hidden" name="id" value={p.id}/><h2>{p.id ? 'Modifier un membre' : 'Ajouter un membre'}</h2><label>Nom<input name="name" defaultValue={p.name} maxLength={100} required/></label><label className="check"><input type="checkbox" name="active" defaultChecked={p.active}/> Membre actif</label><Button type="submit">{p.id ? 'Enregistrer' : 'Ajouter'}</Button></form>)}</div>}
 {section === 'tasks' && <div className="grid">{[...tasks, { id: '', name: '', active: true, occurrencesPerDay: 1 }].map(t => <form className="panel stack" action={mutate} key={t.id}><input type="hidden" name="kind" value="task"/><input type="hidden" name="id" value={t.id}/><h2>{t.id ? 'Modifier une tâche' : 'Ajouter une tâche'}</h2><label>Nom<input name="name" defaultValue={t.name} maxLength={100} required/></label><label>Occurrences par jour<input type="number" name="count" defaultValue={t.occurrencesPerDay} min={1} max={24} required/></label><label>Libellés séparés par une virgule<input name="labels" placeholder="midi, soir" defaultValue={occurrences.filter(o => o.taskId === t.id && o.position <= t.occurrencesPerDay).sort((a, b) => a.position - b.position).map(o => o.label).join(', ')}/></label><label className="check"><input type="checkbox" name="active" defaultChecked={t.active}/> Tâche active</label><Button type="submit">{t.id ? 'Enregistrer' : 'Ajouter'}</Button></form>)}</div>}
 {section === 'settings' && <><p>Ces règles concernent les prochaines générations. Les journées existantes et vos corrections sont conservées.</p><form action={mutate} className="panel stack"><input type="hidden" name="kind" value="settings"/><div className="grid"><label>Date de début<input type="date" name="startDate" defaultValue={config?.startDate || today(house?.timezone || 'Africa/Johannesburg')} readOnly={config?.active} required/></label><label>Jours par bloc<input type="number" name="generationDays" min={1} max={365} defaultValue={config?.generationDays || 7} required/></label><label>Mode<select name="mode" defaultValue={config?.mode || 'FIXED'}><option value="FIXED">Fixe</option><option value="RANDOM">Aléatoire</option></select></label><label>Fuseau horaire de la maison<input name="timezone" defaultValue={house?.timezone || 'Africa/Johannesburg'} required/></label></div><h2>Répartition de référence</h2><p>Attribuez chaque occurrence pour utiliser le mode fixe.</p>{tasks.filter(t => t.active).flatMap(t => occurrences.filter(o => o.taskId === t.id && o.position <= t.occurrencesPerDay).map(o => <label key={o.id}>{t.name} · {o.label}<select name={'fixed:' + o.id} defaultValue={references.find(r => r.occurrenceId === o.id)?.memberId || ''}><option value="">Choisir un membre</option>{people.filter(p => p.active).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>))}<Button type="submit">Enregistrer la configuration</Button></form>{!config?.active && <form action={mutate} className="panel"><input type="hidden" name="kind" value="start"/><h2>Tout est prêt ?</h2><p>Enregistrez la configuration, puis générez le premier bloc.</p><Button type="submit">Démarrer le planning</Button></form>}{config?.active && <p className="success">Planning démarré · renouvellement automatique à la fin de chaque bloc.</p>}</>}
 {section === 'planning' && <>{!selected ? <div className="panel">Aucun planning généré. <Link href="/admin/settings">Configurer le planning →</Link></div> : <><div className="date-strip">{days.map(d => <Link aria-current={d.id === selected.id ? 'date' : undefined} href={'?date=' + d.date} key={d.id}>{d.date.slice(5)}</Link>)}</div><h2>{displayDate(selected.date)}</h2><div className="grid">{assignments.filter(a => a.dayId === selected.id).map(a => <form key={a.id} action={mutate} className="panel stack"><input type="hidden" name="kind" value="assignment"/><input type="hidden" name="id" value={a.id}/><h3>{a.taskName} · {a.label}</h3><p>Responsable : {people.find(p => p.id === a.memberId)?.name}</p><label>Réattribuer à<select name="memberId" defaultValue={a.memberId}>{!people.find(p => p.id === a.memberId)?.active && <option value={a.memberId} disabled>Membre désactivé</option>}{people.filter(p => p.active).map(p => <option value={p.id} key={p.id}>{p.name}</option>)}</select></label><Button type="submit">Enregistrer</Button></form>)}</div></>}</>}
 </main>;
}
