import { generatePlanning } from '@/services/planning';
import { timingSafeEqual } from 'node:crypto';
export async function GET(request: Request) {
    const supplied = Buffer.from(request.headers.get('authorization') || '');
    const secret = process.env.CRON_SECRET;
    if (!secret)
        return Response.json({ error: 'Cron non configuré' }, { status: 503 });
    const expected = Buffer.from('Bearer ' + secret);
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected))
        return Response.json({ error: 'Non autorisé' }, { status: 401 });
    try {
        return Response.json({ generated: await generatePlanning() });
    }
    catch (error) {
        console.error('Génération impossible', error);
        return Response.json({ error: 'Génération impossible. Vérifiez les membres, tâches et la répartition fixe.' }, { status: 422 });
    }
}
