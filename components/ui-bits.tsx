import { MEMBER_ICONS, isMemberIcon } from '@/components/icons';
export const PALETTE = 6;
export function Avatar({ name, icon, color, size = 'md' }: {
    name: string;
    icon?: string | null;
    color: number;
    size?: 'sm' | 'md' | 'lg';
}) {
    return <span className={`avatar av-${size} m${color}`} aria-hidden="true">{isMemberIcon(icon) ? (() => { const Glyph = MEMBER_ICONS[icon].icon; return <Glyph size={size === 'lg' ? 28 : size === 'md' ? 19 : 13} strokeWidth={2}/>; })() : name.slice(0, 1).toUpperCase()}</span>;
}
// Anneau de progression (SVG) : value / max.
export function Ring({ value, max, size = 132, label }: {
    value: number;
    max: number;
    size?: number;
    label?: string;
}) {
    const radius = 52, circumference = 2 * Math.PI * radius, ratio = max ? Math.min(1, value / max) : 0;
    return <div className="ring" style={{ width: size, height: size }} role="img" aria-label={`${value} sur ${max}${label ? ' ' + label : ''}`}>
        <svg viewBox="0 0 120 120"><defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--g1)"/><stop offset="1" stopColor="var(--g2)"/></linearGradient></defs>
            <circle cx="60" cy="60" r={radius} className="ring-bg"/>
            <circle cx="60" cy="60" r={radius} className="ring-fg" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - ratio)} transform="rotate(-90 60 60)"/></svg>
        <div className="ring-text"><strong>{value}</strong><span>/ {max}</span></div>
    </div>;
}
