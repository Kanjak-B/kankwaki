import type { Metadata, Viewport } from 'next';
import { Montserrat } from 'next/font/google';
import './globals.css';
const montserrat = Montserrat({ subsets: ['latin'], display: 'swap', variable: '--font-montserrat' });
export const metadata: Metadata = { title: { default: 'Kankwaki · Notre maison', template: '%s · Kankwaki' }, description: 'Qui fait quoi aujourd’hui ? Le planning partagé des tâches de la maison.', applicationName: 'Kankwaki', appleWebApp: { capable: true, title: 'Kankwaki', statusBarStyle: 'black-translucent' } };
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#fdf8ff' }, { media: '(prefers-color-scheme: dark)', color: '#12111c' }], colorScheme: 'light dark', width: 'device-width', initialScale: 1 };
export default function RootLayout({ children }: {
    children: React.ReactNode;
}) { return <html lang="fr" className={montserrat.variable}><body>{children}</body></html>; }
