import { relativeKpiChange, renderKpiHistory, renderKpiReading } from '../../src/components/analytical-kpi';
import { describe, expect, it } from 'vitest';
import { badge } from '../../src/components/status-badge';
import { formatKpi } from '../../src/components/kpi-format';

describe('Atelier presentation', () => {
  it.each([
    ['À fournir', 'info'], ['Refusé', 'danger'], ['Validé', 'success'],
    ['En retard', 'danger'], ['À corriger', 'action'], ['État historique', 'neutral'],
  ])('renders %s with readable text and a semantic icon', (label, family) => {
    const html = badge(label);
    expect(html).toContain(`ds-status-${family}`);
    expect(html).toContain(label);
    expect(html).toContain('aria-hidden="true"');
  });

  it('distinguishes rejection from lateness with an icon and label', () => {
    expect(badge('Refusé').match(/<svg.*<\/svg>/)?.[0])
      .not.toBe(badge('En retard').match(/<svg.*<\/svg>/)?.[0]);
    expect(badge('<article>')).toContain('&lt;article&gt;');
  });

  it('keeps scale, zero and unavailable values distinct', () => {
    expect(formatKpi(9.2, 10)).toBe('9,2/10');
    expect(formatKpi(4.8, 5)).toBe('4,8/5');
    expect(formatKpi(8400, 'EUR').replace(/\s/gu, ' ')).toBe('8 400 €');
    expect(formatKpi(0)).toBe('0');
    expect(formatKpi(null)).toBe('—');
    expect(formatKpi(Number.NaN)).toBe('—');
  });
});

describe('analytical KPI states', () => {
  it('distinguishes loading, recovery error, invalid and unavailable', () => {
    expect(renderKpiReading({ kind: 'loading' })).toContain('aria-busy="true"');
    expect(renderKpiReading({ kind: 'error' })).toContain('Indicateur indisponible');
    expect(renderKpiReading({ kind: 'value', value: Infinity })).toContain('Valeur invalide');
    expect(renderKpiReading({ kind: 'unavailable' })).toContain('Non renseigné');
  });

  it('charts a supplied history with an accessible text alternative', () => {
    expect(renderKpiHistory([2], 'Historique')).toBe('');
    expect(renderKpiHistory([2, Number.NaN], 'Historique')).toBe('');
    expect(renderKpiHistory([2, 4, 3, 5], 'Hausse de 2 à 5')).toContain('2.00,30.00');
    expect(renderKpiHistory([2, 4, 3, 5], 'Hausse de 2 à 5')).toContain('aria-label="Hausse de 2 à 5"');
  });

  it('compares equivalent periods with a nonzero reference only', () => {
    expect(relativeKpiChange(14, 10, true)).toBe(.4);
    expect(relativeKpiChange(14, 10, false)).toBeNull();
    expect(relativeKpiChange(14, 0, true)).toBeNull();
  });
});
