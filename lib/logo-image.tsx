import { ImageResponse } from 'next/og';
// Logo en PNG (icônes d'application) : fond lavande plein, pastille arrondie.
export function logoImage(size: number, rounded = true) {
    return new ImageResponse(<div style={{ width: size, height: size, display: 'flex', background: '#d0bcff', borderRadius: rounded ? size * 0.3125 : 0 }}>
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" stroke="#2b1d52" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M13 31 32 15l19 16"/><path d="M19 27v20a3 3 0 0 0 3 3h20a3 3 0 0 0 3-3V27"/><path d="m26 38 4.5 4.5L39 33.5"/></svg>
    </div>, { width: size, height: size });
}
