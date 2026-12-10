import { isRealMode } from '../../core/runtime-mode';
import { escapeHtml } from '../../utils/html';

interface FilterState {
  search: string;
  filter: string;
}

export function renderFilterControls(
  state: FilterState,
  placeholder: string,
  options: readonly (readonly [string, string])[],
): string {
  const items = options.map(([key, label]) =>
    `<option value="${escapeHtml(key)}" ${state.filter === key ? 'selected' : ''}>${escapeHtml(label)}</option>`,
  );
  return `<div class="toolbar"><div class="filters"><input class="field search" aria-label="Rechercher" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(state.search)}" oninput="onSearch(this.value)"><select class="field" aria-label="Filtrer" onchange="onFilter(this.value)">${items.join('')}</select></div>${isRealMode()?'':'<span class="badge purple">Données fictives</span>'}</div>`;
}

export function renderPreservingSearchSelection(doc: Document, render: () => void): void {
  const active = doc.activeElement;
  const position = active instanceof HTMLInputElement ? active.selectionStart : null;
  render();
  const search = doc.querySelector<HTMLInputElement>('.field.search');
  search?.focus();
  if (position !== null) search?.setSelectionRange(position, position);
}
