import type { Metadata, Viewport } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Kankwaki · Notre maison', description: 'Qui fait quoi aujourd’hui ? Le planning partagé des tâches de la maison.', applicationName: 'Kankwaki', appleWebApp: { capable: true, title: 'Kankwaki', statusBarStyle: 'default' }, icons: { apple: '/apple-touch-icon.png' } };
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f3f2ec' }, { media: '(prefers-color-scheme: dark)', color: '#07100d' }], colorScheme: 'light dark', width: 'device-width', initialScale: 1 };
export default function RootLayout({ children }: {
    children: React.ReactNode;
}) { return <html lang="fr"><body>{children}</body></html>; }
