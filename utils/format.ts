const HTML_LOCALES: Record<string, string> = { 'pt-br': 'pt-BR', 'es-mx': 'es-MX', 'en-us': 'en-US' };

function htmlLocale(language: string) {
  return HTML_LOCALES[language] ?? 'pt-BR';
}

export function formatQuantity(value: string | number | null | undefined, language: string, unit?: string | null) {
  if (value === null || value === undefined || value === '') return '—';

  const formatted = new Intl.NumberFormat(htmlLocale(language), { maximumFractionDigits: 4 }).format(Number(value));

  return unit ? `${formatted} ${unit}` : formatted;
}

export function formatDate(value: string | null | undefined, language: string) {
  if (!value) return '—';

  const [year, month, day] = value.slice(0, 10).split('-').map(Number);

  return new Intl.DateTimeFormat(htmlLocale(language), { timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function formatDateTime(value: string | null | undefined, language: string) {
  if (!value) return '—';

  return new Intl.DateTimeFormat(htmlLocale(language), { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
}

export function daysUntil(date: string | null | undefined, today = new Date()) {
  if (!date) return null;

  const [year, month, day] = date.slice(0, 10).split('-').map(Number);
  const target = Date.UTC(year, month - 1, day);
  const base = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());

  return Math.round((target - base) / 86_400_000);
}
