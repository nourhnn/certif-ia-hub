import type { DialogState } from '../components/dialog-state';
import type { Role } from '../core/router';

export const staffDecisionKinds = Object.freeze([
  'replace-staff',
  'revalidate-staff',
  'withdraw-staff',
  'expire-staff',
  'confirm-staff',
  'approve-staff',
] as const);

const internalKinds = [
  ...staffDecisionKinds,
  'reschedule',
  'reschedule-formation',
  'edit-session',
  'prepare-proposal',
  'whatsapp-draft',
  'amo-milestones',
  'agenda-conflicts',
  'amo-notifications',
  'trainer-staffing',
  'trainer-observation',
  'agenda-formation',
  'client-fiche-more',
  'client-fiche-contact',
  'folder',
  'review',
  'create-extra-deliverable',
] as const;

const trainerKinds = ['google-calendar', 'trainer-notifications', 'trainer-folder'] as const;

const sharedKinds = [
  'client-presentation-message',
  'hub-search',
  'hub-settings',
  'hub-terms',
  'trainer-feedback',
  'document-preview',
  'availability',
  'calendar-event',
  'matching',
  'mission-info',
  'mission-contacts',
  'upload',
  'upload-internal',
] as const;

type DialogKind =
  (typeof internalKinds)[number] | (typeof trainerKinds)[number] | (typeof sharedKinds)[number];

const allowedByRole: Record<Role, ReadonlySet<string>> = {
  amo: new Set([...internalKinds, ...sharedKinds]),
  formateur: new Set([...trainerKinds, ...sharedKinds]),
};

export type DialogHandlers = Record<DialogKind, (dialog: DialogState) => string>;

export function routeDialog(
  role: Role,
  dialog: DialogState,
  handlers: Partial<DialogHandlers>,
): string {
  const { kind } = dialog;
  if (!allowedByRole[role].has(kind) || !Object.hasOwn(handlers, kind)) return '';
  return handlers[kind as DialogKind]?.(dialog) ?? '';
}
