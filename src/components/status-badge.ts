import { escapeHtml } from '../utils/html';
import { mobileIcon } from './icons';

const statuses = {
  info: ['À fournir', 'Non déposé', 'À déposer', 'Envoyée', 'Planifié', 'À planifier', 'Déposé', 'Reçu'],
  wait: ['En attente', 'En attente client', 'À confirmer avec le client', 'À risque', 'En cours', 'À revalider', 'Liste de remplacement', 'Partiel'],
  action: ['À valider', 'À corriger', 'En vérification', 'Correction demandée', 'À staffer'],
  success: ['Validé', 'Validée', 'Confirmé', 'Confirmée', 'Complet', 'Acceptée', 'Réalisé', 'Réalisée', 'Terminé', 'Disponible', 'Mission attribuée', 'Synchronisé'],
  danger: ['Refusé', 'Refusée', 'En retard', 'Impossible', 'Occupé', 'Bloqué', 'Échec', 'Erreur'],
  neutral: ['Brouillon', 'Annulé', 'Annulée', 'Expirée', 'Non applicable', 'Inconnu', 'Non connecté'],
} as const;

type Family = keyof typeof statuses;
const icons: Record<Family, string> = {
  info: 'docs', wait: 'calendar', action: 'list', success: 'check', danger: 'close', neutral: 'more',
};
const lookup = new Map(
  (Object.keys(statuses) as Family[]).flatMap(family =>
    statuses[family].map(label => [label.toLocaleLowerCase('fr-FR'), family] as const),
  ),
);

export function badge(value: unknown): string {
  const label = typeof value === 'string' && value.trim() ? value.trim() : 'Non renseigné';
  const family = lookup.get(label.toLocaleLowerCase('fr-FR')) ?? 'neutral';
  const icon = label === 'En retard' ? 'calendar' : icons[family];
  return `<span class="badge ds-status ds-status-${family}">${mobileIcon(icon, 14)}${escapeHtml(label)}</span>`;
}
