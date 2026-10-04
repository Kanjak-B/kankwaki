import type { Metadata, Viewport } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Kankwaki · Notre maison', description: 'Qui fait quoi aujourd’hui ? Le planning partagé des tâches de la maison.', applicationName: 'Kankwaki', appleWebApp: { capable: true, title: 'Kankwaki', statusBarStyle: 'default' }, icons: { apple: '/apple-touch-icon.png' } };
export const viewport: Viewport = { themeColor: '#245b46', width: 'device-width', initialScale: 1 };
export default function RootLayout({ children }: {
    children: React.ReactNode;
}) { return <html lang="fr"><body>{children}</body></html>; }
