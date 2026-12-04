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

export const standardDeliverables = {
  AUDIT: { title: 'Audit client', scope: 'formation' },
  CADRAGE: { title: 'Compte rendu de cadrage', scope: 'formation' },
  PROGRAMME: { title: 'Programme de formation', scope: 'formation' },
  SUPPORT: { title: 'Support pédagogique', scope: 'assignment' },
  PHOTOS: { title: 'Photos de formation', scope: 'session' },
  RETOUR: { title: 'Retour formateur', scope: 'assignment' },
  BILANS: { title: 'Bilan de formation', scope: 'formation' },
} as const;
