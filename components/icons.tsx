import { Anchor, Bird, Bug, Cat, Coffee, Dog, Fish, Flower2, Gem, Heart, Leaf, Moon, Mountain, Rabbit, Rocket, Squirrel, Star, Sun, TreePine, Turtle, type LucideIcon } from 'lucide-react';
// Icônes de profil (clé stockée dans members.emoji, colonne historique).
export const MEMBER_ICONS: Record<string, {
    icon: LucideIcon;
    label: string;
}> = {
    cat: { icon: Cat, label: 'Chat' }, dog: { icon: Dog, label: 'Chien' }, bird: { icon: Bird, label: 'Oiseau' }, fish: { icon: Fish, label: 'Poisson' },
    rabbit: { icon: Rabbit, label: 'Lapin' }, squirrel: { icon: Squirrel, label: 'Écureuil' }, turtle: { icon: Turtle, label: 'Tortue' }, bug: { icon: Bug, label: 'Coccinelle' },
    flower: { icon: Flower2, label: 'Fleur' }, leaf: { icon: Leaf, label: 'Feuille' }, tree: { icon: TreePine, label: 'Sapin' }, mountain: { icon: Mountain, label: 'Montagne' },
    sun: { icon: Sun, label: 'Soleil' }, moon: { icon: Moon, label: 'Lune' }, star: { icon: Star, label: 'Étoile' }, heart: { icon: Heart, label: 'Cœur' },
    gem: { icon: Gem, label: 'Gemme' }, rocket: { icon: Rocket, label: 'Fusée' }, anchor: { icon: Anchor, label: 'Ancre' }, coffee: { icon: Coffee, label: 'Café' },
};
export const isMemberIcon = (value: unknown): value is string => typeof value === 'string' && value in MEMBER_ICONS;
