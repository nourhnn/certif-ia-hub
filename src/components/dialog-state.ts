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
};

export function renderDialog(kind: string, content: string, operational: boolean): string {
  const label = Object.hasOwn(dialogLabels, kind) ? dialogLabels[kind] : 'Détail';
  return `<div class="modal-back" role="presentation" onclick="if(event.target===this)closeModal()"><div class="modal ${operational ? 'ops-modal' : ''}" role="dialog" aria-modal="true" aria-label="${escapeHtml(label)}"><button class="modal-close" aria-label="Fermer" onclick="closeModal()">×</button>${content}</div></div>`;
}
