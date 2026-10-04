import Link from 'next/link';
import { loadSite } from '@/lib/site';
import { memberLogout } from '../member/actions';
import { MainNav } from '@/components/nav-links';
import { Avatar } from '@/components/ui-bits';
import { Logo } from '@/components/logo';
export default async function SiteLayout({ children }: {
    children: React.ReactNode;
}) {
    const { house, self, people } = await loadSite();
    return <div className="app">
        <header className="topbar">
            <Link className="brand" href="/"><Logo size={32}/><span>Kankwaki</span><em>{house?.name && house.name !== 'Kankwaki' ? house.name : ''}</em></Link>
            <MainNav variant="top"/>
            <div className="topbar-actions">{self ? <Link className="ghost" href="/moi" title="Mon espace"><Avatar name={self.name} icon={self.icon} color={people[self.id].color} size="sm"/>{self.name}</Link> : <Link className="pill pill-solid" href="/connexion">Connexion</Link>}{self && <form action={memberLogout}><button className="ghost subtle" title="Se déconnecter">Quitter</button></form>}<Link className="ghost subtle" href="/admin">Admin</Link></div>
        </header>
        {children}
        <footer className="foot"><span>La maison s’organise, ensemble.</span><span className="author-credit"><span>By Kanjak</span> | <a href="https://github.com/Kanjak-B" target="_blank" rel="noopener noreferrer" aria-label="Profil GitHub de Kanjak-B">GitHub ↗</a></span></footer>
        <MainNav variant="tabs"/>
    </div>;
}
