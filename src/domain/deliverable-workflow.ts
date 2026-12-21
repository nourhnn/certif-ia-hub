export type DepositFormat = 'file' | 'link' | 'text' | 'audio' | 'note';
export const depositLimit = 12 * 1024 * 1024;

export function safeDepositLink(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function depositFormats(type: string): readonly DepositFormat[] {
  if (type === 'PHOTOS') return ['file'];
  if (type === 'CADRAGE' || type === 'RETOUR') return ['note', 'file', 'link', 'text', 'audio'];
  return ['file', 'link'];
}

export function depositRequiresNote(type: string, noteOptional?: boolean): boolean {
  return type !== 'PHOTOS' && (type !== 'COMPLEMENT' || noteOptional !== true);
}

export function depositStatus(type: string, requiresReview?: boolean): 'Validé' | 'Déposé' {
  if (['AUDIT', 'CADRAGE', 'PROGRAMME', 'SUPPORT', 'BILANS'].includes(type)) return 'Déposé';
  return requiresReview === false || (type === 'PHOTOS' && requiresReview !== true) ? 'Validé' : 'Déposé';
}

/**
 * Validated with Nour (10 Dec 2026): for a formation with several sessions, audit, cadrage, programme
 * and support are expected once per formation (the support once per trainer); a bilan is expected per session.
 * Validated with Nour (15 Dec 2026): programme and support are written and filed by the trainer, then validated by the AMO.
 */
export const standardDeliverables = {
  AUDIT: { title: 'Audit client', scope: 'formation' },
  CADRAGE: { title: 'Compte rendu de cadrage', scope: 'formation' },
  PROGRAMME: { title: 'Programme de formation', scope: 'formation' },
  SUPPORT: { title: 'Support pédagogique', scope: 'formation' },
  PHOTOS: { title: 'Photos de formation', scope: 'session' },
  RETOUR: { title: 'Retour formateur', scope: 'assignment' },
  BILANS: { title: 'Bilan de formation', scope: 'session' },
} as const;

/** A programme is conform as a PDF or as a Google Doc kept in Drive. */
export function programmeFormatAccepted(version: { filename?: string; mimeType?: string } | undefined): boolean {
  return /\.pdf$/i.test(version?.filename ?? '') || version?.mimeType === 'application/pdf' || version?.mimeType === 'application/vnd.google-apps.document';
}
