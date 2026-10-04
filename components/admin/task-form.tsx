'use client';
import { useState } from 'react';
import { Minus, Plus, Star } from 'lucide-react';
import { ConfirmButton } from '@/components/confirm-button';
type Task = {
    id: string;
    name: string;
    weight: number;
    labels: string[];
    active: boolean;
};
const LEVELS = ['Rapide', 'Léger', 'Moyen', 'Costaud', 'Corvée'];
const TEMPLATES: {
    name: string;
    weight: number;
    labels: string[];
}[] = [
    { name: 'Cuisiner', weight: 3, labels: ['midi', 'soir'] }, { name: 'Vaisselle', weight: 2, labels: ['soir'] }, { name: 'Poubelles', weight: 1, labels: ['matin'] },
    { name: 'Courses', weight: 2, labels: [''] }, { name: 'Salon', weight: 2, labels: [''] }, { name: 'Salle de bain', weight: 3, labels: [''] },
    { name: 'Linge', weight: 2, labels: [''] }, { name: 'Plantes', weight: 1, labels: [''] },
];
// Formulaire de tâche : modèles rapides, difficulté en un clic, occurrences éditables.
export function TaskForm({ task, action, children }: {
    task: Task;
    action: (form: FormData) => void | Promise<void>;
    children?: React.ReactNode;
}) {
    const [name, setName] = useState(task.name);
    const [weight, setWeight] = useState(task.weight);
    const [labels, setLabels] = useState(task.labels.length ? task.labels : ['']);
    const resize = (count: number) => setLabels(prev => Array.from({ length: Math.min(24, Math.max(1, count)) }, (_, i) => prev[i] ?? ''));
    return <form action={action} className="stack">
        <input type="hidden" name="kind" value="task"/><input type="hidden" name="id" value={task.id}/>
        <input type="hidden" name="count" value={labels.length}/><input type="hidden" name="labels" value={labels.map(l => l.replace(/,/g, ' ').trim()).join(',')}/>
        {!task.id && <div className="field"><label>Partir d’un modèle</label><div className="chips">{TEMPLATES.map(t => <button type="button" key={t.name} className="chip-btn" onClick={() => { setName(t.name); setWeight(t.weight); setLabels(t.labels); }}>{t.name}</button>)}</div></div>}
        <div className="field"><label htmlFor="task-name">Nom de la tâche</label><input id="task-name" name="name" value={name} onChange={e => setName(e.target.value)} maxLength={100} placeholder="Ex. Vaisselle" required/></div>
        <div className="field"><label>Difficulté <span className="hint-inline">· détermine les points et l’équité</span></label>
            <div className="seg" role="radiogroup">{LEVELS.map((label, i) => <label key={label} className={weight === i + 1 ? 'on' : ''}><input type="radio" name="weight" value={i + 1} checked={weight === i + 1} onChange={() => setWeight(i + 1)}/><span className="seg-stars">{Array.from({ length: i + 1 }, (_, k) => <Star key={k} size={11} fill="currentColor" strokeWidth={0}/>)}</span><span>{label}</span></label>)}</div></div>
        <div className="field"><label>Combien de fois par jour ?</label>
            <div className="stepper"><button type="button" className="pill" aria-label="Moins" onClick={() => resize(labels.length - 1)} disabled={labels.length <= 1}><Minus size={15}/></button><strong>{labels.length}</strong><button type="button" className="pill" aria-label="Plus" onClick={() => resize(labels.length + 1)}><Plus size={15}/></button><span className="hint-inline">fois par jour</span></div>
            <div className="labels">{labels.map((l, k) => <input key={k} value={l} onChange={e => setLabels(prev => prev.map((x, j) => j === k ? e.target.value : x))} maxLength={40} placeholder={labels.length === 1 ? 'Libellé facultatif (ex. matin)' : `Moment ${k + 1} (ex. midi)`} aria-label={`Libellé de l’occurrence ${k + 1}`}/>)}</div></div>
        {children}
        <label className="switch"><input type="checkbox" name="active" defaultChecked={task.active}/><span className="track"/> Tâche active</label>
        <div className="row-actions"><button type="submit">{task.id ? 'Enregistrer' : 'Ajouter la tâche'}</button>{task.id && <ConfirmButton className="danger" name="intent" value="delete" formNoValidate message={`Supprimer « ${task.name} » ? Les occurrences à venir seront retirées du planning.`}>Supprimer</ConfirmButton>}</div>
    </form>;
}
