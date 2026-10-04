// Construit une URL avec des paramètres facultatifs (les valeurs vides sont ignorées).
export function link(path: string, params: Record<string, string | undefined> = {}) {
    const query = Object.entries(params).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v!)}`).join('&');
    return query ? `${path}?${query}` : path;
}
