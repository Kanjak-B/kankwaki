// Logo Kankwaki : une maison dont la porte est une coche (la maison qui s'organise).
export function Logo({ size = 32 }: {
    size?: number;
}) {
    return <svg className="logo" width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Kankwaki">
        <rect width="64" height="64" rx="20" fill="var(--accent)"/>
        <g fill="none" stroke="var(--on-accent)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 31 32 15l19 16"/>
            <path d="M19 27v20a3 3 0 0 0 3 3h20a3 3 0 0 0 3-3V27"/>
            <path d="m26 38 4.5 4.5L39 33.5"/>
        </g>
    </svg>;
}
