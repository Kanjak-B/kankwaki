import { redirect } from 'next/navigation';
import { KeyRound, UserRound } from 'lucide-react';
import { loadSite } from '@/lib/site';
import { memberLogin } from '../../member/actions';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Connexion' };
export default async function LoginPage({ searchParams }: {
    searchParams: Promise<{
        error?: string;
    }>;
}) {
    const [{ self }, query] = await Promise.all([loadSite(), searchParams]);
    if (self)
        redirect('/moi');
    return <section className="card login">
        <div><p className="eyebrow">Espace membre</p><h1>Content de te revoir.</h1><p className="muted">Retrouve tes tâches, tes points et ton agenda.</p></div>
        {query.error && <p role="alert" className="notice">{query.error === 'locked' ? 'Trop d’essais. Réessayez dans 10 minutes.' : 'Identifiant ou code incorrect.'}</p>}
        <form action={memberLogin} className="stack">
            <div className="field"><label htmlFor="username">Identifiant</label><div className="input-icon"><UserRound size={17}/><input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="ex. alice" required/></div></div>
            <div className="field"><label htmlFor="pin">Code</label><div className="input-icon"><KeyRound size={17}/><input id="pin" name="pin" type="password" inputMode="numeric" autoComplete="current-password" pattern="\d{4,6}" placeholder="4 à 6 chiffres" required/></div></div>
            <button>Entrer</button>
        </form>
        <p className="muted tiny">Identifiant ou code oublié ? Demande à l’administrateur de la maison.</p>
    </section>;
}
