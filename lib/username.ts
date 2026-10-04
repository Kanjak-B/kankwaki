// Identifiant de connexion d'un membre : 3 à 30 caractères, minuscules, chiffres, point, tiret, tiret bas.
export const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/;
export const USERNAME_HINT = 'Identifiant : 3 à 30 caractères (lettres minuscules, chiffres, . _ -).';
export function normalizeUsername(value: unknown) { return String(value ?? '').trim().toLowerCase(); }
export function validateUsername(value: unknown) {
    const username = normalizeUsername(value);
    if (!USERNAME_RE.test(username))
        throw new Error(USERNAME_HINT);
    return username;
}
// Identifiant proposé à partir d'un prénom : « Céline Martin » → « celinemartin ».
export function slugifyName(name: string) {
    const base = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24);
    return base.length >= 3 ? base : (base + 'membre').slice(0, 24);
}
