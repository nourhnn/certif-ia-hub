import { renderKpiHistory, renderKpiReading } from '../../src/components/analytical-kpi';
import { badge, formatKpi, metric } from '../../src/components/primitives';

const tone = document.querySelector<HTMLSelectElement>('#tone');
tone?.addEventListener('change', () => { document.documentElement.dataset.hubTone = tone.value; });
const statuses = document.querySelector('#statuses');
if (statuses) statuses.innerHTML = ['À fournir', 'Refusé', 'Validé', 'À corriger', 'En retard', 'État historique'].map(badge).join('');
const metrics = document.querySelector('#metrics');
if (metrics) metrics.innerHTML = [
  metric('Recommandation', formatKpi(9.2, 10), 'Exemple de présentation'),
  metric('Note formation', formatKpi(null, 5), 'Non renseigné'),
  metric('Missions réalisées', 0, 'Ce mois'),
  metric('Gains TTC', formatKpi(8400, 'EUR'), 'Exemple de présentation'),
].join('') + `<div class="card">Exemple d’historique fictif ${renderKpiHistory([2, 4, 3, 5], 'Hausse de 2 à 5 sur quatre périodes fictives')}</div>
  <div class="card">${renderKpiReading({ kind: 'loading' })} ${renderKpiReading({ kind: 'error' })}</div>`;
document.querySelector('.tabs')?.addEventListener('click', event => {
  if (!(event.target instanceof HTMLButtonElement)) return;
  document.querySelectorAll('.tabs button').forEach(button => {
    const active = event.target === button;
    button.classList.toggle('selected', active);
    button.setAttribute('aria-pressed', String(active));
  });
});
