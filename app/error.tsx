'use client';
import { Logo } from '@/components/logo';
export default function ErrorPage({ retry }: {
    retry: () => void;
}) { return <main className="shell narrow center-page"><Logo size={48}/><h1>Le planning est momentanément indisponible.</h1><p>Réessayez dans un instant. Si le problème persiste, contactez l’administrateur de la maison.</p><button onClick={retry}>Réessayer</button></main>; }
