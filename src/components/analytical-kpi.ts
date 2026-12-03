import { escapeHtml } from '../utils/html';
import { formatKpi } from './kpi-format';

export type KpiReading =
  | { kind: 'value'; value: number }
  | { kind: 'unavailable' | 'loading' | 'error' };

export function renderKpiReading(reading: KpiReading, unit?: 5 | 10 | 'EUR'): string {
  switch (reading.kind) {
    case 'value': {
      const value = formatKpi(reading.value, unit);
      return value === '—' ? '<strong aria-label="Valeur invalide">—</strong>' :
        `<strong>${escapeHtml(value)}</strong>`;
    }
    case 'unavailable': return '<strong aria-label="Non renseigné">—</strong>';
    case 'loading': return '<span role="status" aria-busy="true">Chargement…</span>';
    case 'error': return '<span role="status">Indicateur indisponible</span>';
  }
}

export function relativeKpiChange(current: number, previous: number, equivalent: boolean): number | null {
  if (!equivalent || !Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null;
  return (current - previous) / Math.abs(previous);
}

export function renderKpiHistory(series: readonly number[], summary: string): string {
  if (series.length < 2 || !series.every(Number.isFinite) || !summary.trim()) return '';
  const low = Math.min(...series);
  const range = Math.max(...series) - low;
  const points = series.map((value, index) => {
    const x = 2 + 96 * index / (series.length - 1);
    const y = range ? 30 - 28 * (value - low) / range : 16;
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(' ');
  return `<svg class="ds-sparkline" viewBox="0 0 100 32" role="img" aria-label="${escapeHtml(summary)}"><polyline points="${points}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
}
