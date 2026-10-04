'use client';
import { useOptimistic, useState, useTransition } from 'react';
// Case à cocher « fait » : réponse immédiate (optimiste), la page se met à jour en arrière-plan.
export function DoneToggle({ done, run, label }: {
    done: boolean;
    run: () => Promise<void>;
    label: string;
}) {
    const [optimistic, setOptimistic] = useOptimistic(done);
    const [error, setError] = useState('');
    const [, start] = useTransition();
    return <button type="button" className={'check-btn' + (optimistic ? ' on' : '')} aria-pressed={optimistic} aria-label={label} title={error || label} onClick={() => start(async () => {
        setError('');
        setOptimistic(!optimistic);
        try {
            await run();
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'Erreur');
        }
    })}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>;
}
// Bouton d'action rapide (passer la main, reprendre, supprimer…).
export function ActionButton({ run, children, className = 'pill', confirmMessage }: {
    run: () => Promise<void>;
    children: React.ReactNode;
    className?: string;
    confirmMessage?: string;
}) {
    const [pending, start] = useTransition();
    const [error, setError] = useState('');
    return <button type="button" className={className} disabled={pending} aria-busy={pending} title={error} onClick={() => { if (confirmMessage && !confirm(confirmMessage))
        return; start(async () => { setError(''); try {
        await run();
    }
    catch (e) {
        setError(e instanceof Error ? e.message : 'Erreur');
        alert(e instanceof Error ? e.message : 'Erreur');
    } }); }}>{pending ? '…' : children}{error && <span className="sr-only"> {error}</span>}</button>;
}
