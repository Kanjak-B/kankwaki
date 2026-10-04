import { logoImage } from '@/lib/logo-image';
export const dynamic = 'force-static';
export function generateStaticParams() { return [{ size: '192' }, { size: '512' }]; }
export async function GET(_request: Request, { params }: {
    params: Promise<{
        size: string;
    }>;
}) {
    const size = (await params).size === '512' ? 512 : 192;
    return logoImage(size, false);
}
