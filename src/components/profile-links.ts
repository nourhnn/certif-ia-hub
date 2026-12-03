import { escapeHtml } from '../utils/html';
import { mobileIcon } from './icons';

export function renderProfileLinks(links: readonly { label: string; icon: string; href: string }[]): string {
  const valid = links.filter(({ href }) =>
    /^mailto:[^\s?&#@]+@[^\s?&#@]+\.[^\s?&#@]+$/i.test(href) ||
    /^tel:\+?[0-9]{6,20}$/.test(href) ||
    /^https:\/\/[^\s]+$/i.test(href),
  );
  if (!valid.length) return '';
  return `<div class="profile-quick-links" role="group" aria-label="Coordonnées et liens">${valid.map(({ label, icon, href }) =>
    `<a href="${escapeHtml(href)}"${href.startsWith('https:') ? ' target="_blank" rel="noopener noreferrer"' : ''}>
      <span>${mobileIcon(icon, 18)}</span>${escapeHtml(label)}</a>`,
  ).join('')}</div>`;
}
