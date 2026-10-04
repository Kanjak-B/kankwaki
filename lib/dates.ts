export function today(timezone: string) { return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
export function addDays(date: string, count: number) { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + count); return d.toISOString().slice(0, 10); }
export function displayDate(date: string) { return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z')); }
export function isCivilDate(value: unknown): value is string { return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(value + 'T12:00:00Z').toISOString().slice(0, 10) === value; }
export function startOfWeek(date: string) { return addDays(date, -((new Date(date + 'T12:00:00Z').getUTCDay() + 6) % 7)); }
export function weekdayShort(date: string) { return new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z')).replace('.', ''); }
export function dayMonth(date: string) { return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z')).replace('.', ''); }
export function weekRange(start: string) { return dayMonth(start) + ' – ' + dayMonth(addDays(start, 6)); }
export function monthStart(date: string) { return date.slice(0, 7) + '-01'; }
export function addMonths(month: string, count: number) { const d = new Date(month + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + count, 1); return d.toISOString().slice(0, 10); }
export function monthLabel(month: string) { return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(month + 'T12:00:00Z')); }
// Semaines (lundi → dimanche) d'un mois ; les jours hors du mois valent null.
export function monthGrid(month: string) {
    const cells: (string | null)[] = Array(((new Date(month + 'T12:00:00Z').getUTCDay() + 6) % 7)).fill(null);
    for (let d = month; d.slice(0, 7) === month.slice(0, 7); d = addDays(d, 1))
        cells.push(d);
    while (cells.length % 7)
        cells.push(null);
    return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}
export function diffDays(from: string, to: string) { return Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 86400000); }
export function timeLabel(iso: string, timezone: string) { return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: timezone }).format(new Date(iso)).replace('.', ''); }
export function weekDaysOf(weekStart: string) { return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)); }
export function lastOfMonth(month: string) { return addDays(addMonths(month, 1), -1); }
