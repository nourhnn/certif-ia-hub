export type DepositFormat = 'file' | 'link' | 'text' | 'audio';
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
  return ['CADRAGE', 'RETOUR'].includes(type)
    ? ['file', 'link', 'text', 'audio']
    : ['file', 'link'];
}

export function depositStatus(type: string, requiresReview?: boolean): 'Validé' | 'Déposé' {
  if (['AUDIT', 'CADRAGE', 'PROGRAMME', 'SUPPORT', 'BILANS'].includes(type)) return 'Déposé';
  return requiresReview === false || (type === 'PHOTOS' && requiresReview !== true) ? 'Validé' : 'Déposé';
}
