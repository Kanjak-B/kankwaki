'use client';
import { useState } from 'react';
const PRESETS = [{ days: 7, label: '1 semaine' }, { days: 14, label: '2 semaines' }, { days: 30, label: '1 mois' }];
// Durée d'un bloc de génération : raccourcis + saisie libre.
export function BlockLength({ defaultValue }: {
    defaultValue: number;
}) {
    const [days, setDays] = useState(defaultValue);
    return <div className="field">
        <label htmlFor="generationDays">Durée d’un bloc (jours)</label>
        <div className="chips">{PRESETS.map(p => <button type="button" key={p.days} className={'chip-btn' + (days === p.days ? ' on' : '')} onClick={() => setDays(p.days)}>{p.label}</button>)}</div>
        <input id="generationDays" type="number" name="generationDays" min={1} max={365} value={days} onChange={e => setDays(Number(e.target.value))} required/>
        <p className="hint">Le planning est généré par blocs complets, puis renouvelé automatiquement à la fin de chaque bloc.</p>
    </div>;
}
