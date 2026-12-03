const decimal = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const euros = new Intl.NumberFormat('fr-FR', {
  style: 'currency', currency: 'EUR', maximumFractionDigits: 0,
});

export function formatKpi(value: unknown, unit?: 5 | 10 | 'EUR'): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  if (unit === 'EUR') return euros.format(value);
  return decimal.format(value) + (unit === undefined ? '' : `/${unit}`);
}
