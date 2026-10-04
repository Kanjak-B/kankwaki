import { History } from 'lucide-react';
import type { AdminData } from '../_lib/data';
import { PageHeader } from '../_lib/ui';
import { timeLabel } from '@/lib/dates';
import { recentActivity } from '@/services/activity';
const KIND_LABEL: Record<string, string> = { login: 'Connexion', member: 'Membre', task: 'Tâche', planning: 'Planning', config: 'Configuration', assign: 'Assignation', absence: 'Absence', done: 'Tâche faite', offer: 'À reprendre', take: 'Reprise' };
export async function Journal({ data }: {
    data: AdminData;
}) {
    const rows = await recentActivity(100);
    return <>
        <PageHeader subtitle="Les 100 dernières actions : qui a modifié, coché ou repris quoi."/>
        {rows.length ? <section className="card journal">{rows.map(r => <div className="log" key={r.id}><time>{timeLabel(r.at, data.timezone)}</time><span className="log-kind">{KIND_LABEL[r.kind] ?? r.kind}</span><span>{r.message}</span></div>)}</section> : <div className="card empty small"><History size={26} strokeWidth={1.5}/><p>Aucune activité enregistrée pour l’instant.</p></div>}
    </>;
}
