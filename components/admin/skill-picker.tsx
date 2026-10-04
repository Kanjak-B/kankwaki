'use client';
import { useState } from 'react';
import { Check, Star } from 'lucide-react';
type Option = {
    id: string;
    name: string;
    hint?: string;
    weight?: number;
    off?: boolean;
};
// Cases à cocher avec « Tout / Aucun » : compétences d'un membre (tâches) ou personnes qualifiées pour une tâche (membres).
export function SkillPicker({ legend, name, options, initial }: {
    legend: string;
    name: 'skill' | 'knownBy';
    options: Option[];
    initial: string[];
}) {
    const [selected, setSelected] = useState(() => new Set(initial));
    const toggle = (id: string) => setSelected(prev => { const next = new Set(prev); if (next.has(id))
        next.delete(id);
    else
        next.add(id); return next; });
    if (!options.length)
        return <div className="field"><label>{legend}</label><p className="hint">Rien à choisir pour l’instant.</p></div>;
    return <fieldset className="skills">
        <legend>{legend}<span className="count-pill">{selected.size}/{options.length}</span></legend>
        <div className="skills-tools"><button type="button" className="link-btn" onClick={() => setSelected(new Set(options.map(o => o.id)))}>Tout cocher</button><button type="button" className="link-btn" onClick={() => setSelected(new Set())}>Tout décocher</button></div>
        <div className="skills-grid">{options.map(o => <label key={o.id} className={'skill' + (selected.has(o.id) ? ' on' : '') + (o.off ? ' off' : '')}>
            <input type="checkbox" name={name} value={o.id} checked={selected.has(o.id)} onChange={() => toggle(o.id)}/>
            <span className="skill-box">{selected.has(o.id) && <Check size={13} strokeWidth={3}/>}</span>
            <span className="skill-text"><strong>{o.name}</strong>{(o.hint || o.weight) && <small>{o.weight ? Array.from({ length: o.weight }, (_, i) => <Star key={i} size={9} fill="currentColor" strokeWidth={0}/>) : null}{o.hint}</small>}</span>
        </label>)}</div>
    </fieldset>;
}
