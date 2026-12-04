import { escapeHtml } from '../utils/html';
import { mobileIcon } from './icons';

interface DirectoryItem {
  name: string;
  detail: string;
  action: string;
  avatarHtml: string;
}

export function renderDirectoryList(items: readonly DirectoryItem[]): string {
  const groups = new Map<string, DirectoryItem[]>();
  for (const item of [...items].sort((a, b) => a.name.localeCompare(b.name, 'fr'))) {
    const letter = item.name.trim().charAt(0).toLocaleUpperCase('fr');
    const group = groups.get(letter) ?? [];
    group.push(item);
    groups.set(letter, group);
  }
  return `<div class="directory-index">${[...groups].map(([letter, group]) => `
    <section class="directory-letter" aria-label="${escapeHtml(letter)}">
      <h2>${escapeHtml(letter)}</h2>
      <div class="directory-rows">${group.map(({ name, detail, action, avatarHtml }) => `
        <button type="button" class="directory-row" onclick="${escapeHtml(action)}">
          ${avatarHtml}<span class="directory-copy"><strong>${escapeHtml(name)}</strong>
          <small>${escapeHtml(detail)}</small></span>${mobileIcon('chevron', 16)}
        </button>`).join('')}</div>
    </section>`).join('')}</div>`;
}
