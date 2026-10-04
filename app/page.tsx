import Link from 'next/link';
import { database } from '@/db';
import * as s from '@/db/schema';
import { asc, eq } from 'drizzle-orm';
import { today, displayDate } from '@/lib/dates';
export const dynamic = 'force-dynamic';
export default async function Home({ searchParams }: {
    searchParams: Promise<{
        date?: string;
    }>;
}) {
    const query = await searchParams;
    const db = database();
    const [house, days, people] = await Promise.all([db.select().from(s.houses).get(), db.select().from(s.days).orderBy(asc(s.days.date)), db.select().from(s.members)]);
    const current = today(house?.timezone || 'Africa/Johannesburg');
    const date = days.some(d => d.date === query.date) ? query.date! : current;
    const day = days.find(d => d.date === date);
    const assigned = day ? await db.select().from(s.assignments).where(eq(s.assignments.dayId, day.id)) : [];
    return <main className="shell"><header><Link className="brand" href="/">Kankwaki</Link><Link className="admin-link" href="/admin">Administration ↗</Link></header><section className="hero"><p className="eyebrow">UNE MAISON, UN ESPRIT D’ÉQUIPE</p><h1>À chacun son petit<br />coup de main.</h1><p>Le quotidien est plus léger quand on le partage.</p></section><div className="day-heading"><div><p className="eyebrow">{date === current ? "AUJOURD’HUI" : 'LE PLANNING'}</p><h2>{displayDate(date)}</h2></div><Link className="secondary" href="/">Aujourd’hui</Link></div><div className="date-strip" aria-label="Journées disponibles">{days.map(d => <Link key={d.id} aria-current={d.date === date ? 'date' : undefined} href={'?date=' + d.date}>{new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d.date + 'T12:00:00Z'))}</Link>)}</div>{!day ? <div className="panel empty"><span>☀</span><h2>Pas encore de planning pour cette journée.</h2><p>{days.length ? 'Choisissez une journée disponible ci-dessus.' : 'L’administrateur prépare la répartition des tâches.'}</p></div> : <div className="grid">{people.filter(p => p.active || assigned.some(a => a.memberId === p.id)).map((p, i) => { const list = assigned.filter(a => a.memberId === p.id); return <article className="panel member-card" key={p.id}><div className="person"><span className={'avatar color-' + i % 4}>{p.name.slice(0, 1).toUpperCase()}</span><div><h3>{p.name}</h3><p>{list.length} tâche{list.length > 1 ? 's' : ''}</p></div></div>{list.length ? <ul>{list.map(a => <li key={a.id}><span className="task-dot"/><div>{a.taskName}<small>{a.label}</small></div></li>)}</ul> : <p className="rest">Rien de prévu. Une journée tranquille !</p>}</article>; })}</div>}<footer>La maison s’organise, ensemble.<span>Kankwaki · {house?.name || 'Notre maison'}</span></footer><div className="author-credit" aria-label="Auteur"><span>By Kanjak</span> | <a href="https://github.com/Kanjak-B" target="_blank" rel="noopener noreferrer" aria-label="Profil GitHub de Kanjak-B">GitHub ↗</a></div></main>;
}
