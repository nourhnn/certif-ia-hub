type ReviewKind = 'observation' | 'carton' | 'bonus';
type CartonLevel = 'jaune' | 'rouge';

interface Review {
  id: string;
  trainerId: number;
  kind: ReviewKind;
  level: CartonLevel | null;
  withdrawal?: { reason: string; at: string; author: string };
  mergedInto?: string;
}

export function isActiveCarton(record: Review): boolean {
  return record.kind === 'carton' && !record.withdrawal && !record.mergedInto;
}

export function prepareInternalReview(
  reviews: readonly Review[],
  input: { trainerId: number; kind: unknown; level: unknown; reason?: string },
  audit: { id: string; createdAt: string },
) {
  const { trainerId, kind, level, reason } = input;
  if (kind !== 'observation' && kind !== 'carton' && kind !== 'bonus') {
    return { error: 'Choisissez une nature.' } as const;
  }
  if (kind === 'carton' && level !== 'jaune' && level !== 'rouge') {
    return { error: 'Sélectionnez un type de carton.' } as const;
  }
  if (!reason || reason.length < 10) {
    return { error: 'Un justificatif de 10 caractères minimum est obligatoire' } as const;
  }

  const previousYellow = kind === 'carton' && level === 'jaune'
    ? reviews.filter((review) => review.trainerId === trainerId && review.level === 'jaune' && isActiveCarton(review)).at(-1)
    : undefined;
  const record = {
    ...audit,
    trainerId,
    kind,
    level: kind === 'carton' ? (previousYellow || level === 'rouge' ? 'rouge' : 'jaune') : null,
    reason,
    verified: false,
    public: false,
    author: 'AMO (démonstration)',
    ...(previousYellow ? { escalatedFrom: previousYellow.id } : {}),
  };
  return { record, previousYellow } as const;
}
