import Link from 'next/link';
import { login } from '../actions';
export default async function Login({ searchParams }: {
    searchParams: Promise<{
        error?: string;
    }>;
}) { const query = await searchParams; return <main className="shell narrow"><Link href="/">← Planning public</Link><p className="eyebrow">KANKWAKI · ADMINISTRATION</p><h1>Bienvenue chez vous.</h1><p>Connectez-vous pour organiser la maison.</p>{query.error && <p role="alert" className="notice">Identifiants incorrects.</p>}<form action={login} className="panel stack"><label>Identifiant<input name="username" autoComplete="username" required/></label><label>Mot de passe<input name="password" type="password" autoComplete="current-password" required/></label><button>Se connecter</button></form></main>; }
