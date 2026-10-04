'use client';
import { useState } from 'react';
import { Dices } from 'lucide-react';
// Champ de code personnel avec génération aléatoire (le code n'est jamais ré-affiché ensuite).
export function PinField({ hasPin }: {
    hasPin: boolean;
}) {
    const [value, setValue] = useState('');
    const generate = () => setValue(String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, '0'));
    return <div className="field">
        <label htmlFor="pin">Code personnel (4 à 6 chiffres){hasPin ? ' · défini' : ''}</label>
        <div className="input-action"><input id="pin" name="pin" inputMode="numeric" pattern="\d{4,6}" autoComplete="off" value={value} onChange={e => setValue(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder={hasPin ? 'Laisser vide pour conserver' : 'Donne accès à l’espace perso'}/>
            <button type="button" className="pill" onClick={generate}><Dices size={15}/>Générer</button></div>
        {value && <p className="hint">À communiquer à la personne : il ne sera plus affiché après l’enregistrement.</p>}
    </div>;
}
