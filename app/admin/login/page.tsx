import Link from 'next/link';
import { login } from '../actions';
import { Logo } from '@/components/logo';
export const metadata = { title: 'Administration' };
export default async function Login({ searchParams }: {
    searchParams: Promise<{
        error?: string;
    }>;
}) {
    const query = await searchParams;
    return <main className="shell narrow">
        <Link className="brand" href="/"><Logo size={32}/><span>Kankwaki</span></Link>
        <p className="eyebrow auth-eyebrow">Administration</p><h1>Bienvenue chez vous.</h1><p className="auth-lead">Connectez-vous pour organiser la maison.</p>
        {query.error && <p role="alert" className="notice">{query.error === 'locked' ? 'Trop d’essais. Réessayez dans 10 minutes.' : 'Identifiants incorrects.'}</p>}
        <form action={login} className="panel stack"><label>Identifiant<input name="username" autoComplete="username" required/></label><label>Mot de passe<input name="password" type="password" autoComplete="current-password" required/></label><button>Se connecter</button></form>
        <Link className="ghost" href="/">‹ Retour au planning</Link>
    </main>;
}
