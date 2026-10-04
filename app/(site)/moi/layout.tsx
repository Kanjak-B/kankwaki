import { redirect } from 'next/navigation';
import { Flame, Star, CircleCheck } from 'lucide-react';
import { addDays, startOfWeek } from '@/lib/dates';
import { loadSite } from '@/lib/site';
import { scores } from '@/services/stats';
import { Avatar } from '@/components/ui-bits';
import { MemberTabs } from '@/components/nav-links';
// Espace membre : réservé aux personnes connectées, organisé en onglets.
export default async function MemberLayout({ children }: {
    children: React.ReactNode;
}) {
    const { self, people, active, entries, current } = await loadSite();
    if (!self)
        redirect('/connexion');
    const monday = startOfWeek(current);
    const mine = scores(entries, active.map(p => p.id), monday, addDays(monday, 6), current).find(b => b.memberId === self.id);
    return <div className="portal">
        <header className="portal-head card">
            <Avatar name={self.name} icon={self.icon} color={people[self.id].color} size="lg"/>
            <div className="portal-id"><p className="eyebrow">Mon espace</p><h1>Salut {self.name}</h1><span className="handle">@{self.username}</span></div>
            <div className="portal-stats"><span><Star size={15}/><b>{mine?.points ?? 0}</b> pts</span><span><Flame size={15} className="flame"/><b>{mine?.streak ?? 0}</b> série</span><span><CircleCheck size={15}/><b>{mine?.done ?? 0}/{mine?.total ?? 0}</b> faites</span></div>
        </header>
        <MemberTabs/>
        {children}
    </div>;
}
