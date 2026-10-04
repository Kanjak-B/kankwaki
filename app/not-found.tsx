import Link from 'next/link';
import { Logo } from '@/components/logo';
export default function NotFound() { return <main className="shell narrow center-page"><Logo size={48}/><h1>Page introuvable</h1><p>Cette page n’existe pas ou a été déplacée.</p><Link className="pill pill-solid" href="/">Retour au planning</Link></main>; }
