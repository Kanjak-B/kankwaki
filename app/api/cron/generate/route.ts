import { generatePlanning } from '@/services/planning';
import { timingSafeEqual } from 'node:crypto';
import { database } from '@/db';
import { logActivity } from '@/services/activity';
export async function GET(request: Request) {
    const supplied = Buffer.from(request.headers.get('authorization') || '');
    const secret = process.env.CRON_SECRET;
    if (!secret)
        return Response.json({ error: 'Cron non configuré' }, { status: 503 });
    const expected = Buffer.from('Bearer ' + secret);
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected))
        return Response.json({ error: 'Non autorisé' }, { status: 401 });
    try {
        const generated = await generatePlanning();
        if (generated)
            await logActivity(database(), 'system', 'planning', `Génération automatique : ${generated} jours ajoutés`);
        return Response.json({ generated });
    }
    catch (error) {
        console.error('Génération impossible', error);
        return Response.json({ error: 'Génération impossible. Vérifiez les membres, tâches et la répartition fixe.' }, { status: 422 });
    }
}
