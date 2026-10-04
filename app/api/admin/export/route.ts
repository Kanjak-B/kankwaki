import { isAdmin } from '@/lib/auth';
import { exportData } from '@/services/admin';
export const dynamic = 'force-dynamic';
// Sauvegarde JSON complète, réservée à l'administrateur connecté.
export async function GET() {
    if (!(await isAdmin()))
        return Response.json({ error: 'Non autorisé' }, { status: 401 });
    const data = await exportData();
    return new Response(JSON.stringify(data, null, 2), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': `attachment; filename="kankwaki-${data.exportedAt.slice(0, 10)}.json"` } });
}
