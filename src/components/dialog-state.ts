import { escapeHtml } from '../utils/html';

export interface DialogState {
  kind: string;
  id?: string | number;
  date?: string;
}

export interface DialogHost {
  modal: DialogState | null;
  uploadFile: File | null;
}

export function setDialog(state: DialogHost, dialog: DialogState | null): void {
  state.uploadFile = null;
  state.modal = dialog;
}

const dialogLabels: Readonly<Record<string, string>> = {
  'trainer-observation': 'Nouvelle observation',
  'trainer-notifications': 'Centre de notifications',
  'amo-notifications': 'Centre de notifications',
  'prepare-proposal': 'Préparer une proposition',
  'whatsapp-draft': 'Suggestion WhatsApp',
  'amo-milestones': 'Jalons AMO',
  'agenda-conflicts': 'Gestion des conflits',
  'agenda-formation': 'Formation',
  'calendar-event': 'Événement agenda',
  'document-preview': 'Détail du document',
  'google-calendar': 'Connexion Google Agenda',
  'hub-settings': 'Réglages',
  'client-fiche-more': 'Plus',
  'client-fiche-contact': 'Contacter',
  'hub-terms': 'Conditions d’utilisation',
};

export function renderDialog(kind: string, content: string, operational: boolean): string {
  const label = Object.hasOwn(dialogLabels, kind) ? dialogLabels[kind] : 'Détail';
  const composer = kind === 'trainer-observation';
  const fullScreen = composer || kind === 'hub-search';
  const size = fullScreen ? 'dialog-full' : 'dialog-sheet';
  const referenceSheet = ['hub-settings','hub-terms','client-fiche-more','client-fiche-contact'].includes(kind);
  const close = composer || referenceSheet ? '' : '<button type="button" class="modal-close" aria-label="Fermer" onclick="closeModal()"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
  const handle = fullScreen || referenceSheet ? '' : '<div class="dialog-grip" aria-hidden="true"></div>';
  return `<div class="modal-back" role="presentation" onclick="if(event.target===this)closeModal()"><div class="modal ${operational ? 'ops-modal' : ''} ${size}${composer ? ' dialog-composer' : ''}${referenceSheet ? ' reference-sheet' : ''}" role="dialog" aria-modal="true" aria-label="${escapeHtml(label)}">${handle}${close}${content}</div></div>`;
}
