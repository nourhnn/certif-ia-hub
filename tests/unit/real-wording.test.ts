import { describe, expect, it } from 'vitest';
import { applyRealWording, realWording } from '../../src/core/real-wording';

describe('real-mode wording', () => {
  it('never calls real data fictitious and keeps unsent-message notices true', () => {
    expect(applyRealWording('Missions réalisées (démo)')).toBe('Missions réalisées');
    expect(applyRealWording('Évaluations communicables — données fictives')).toBe('Évaluations communicables');
    expect(applyRealWording('Envoi simulé — aucun message réel')).toBe('Aucun message n’est envoyé par le Hub pendant la bêta');
    expect(applyRealWording('Fiabilité 80% · démo')).toBe('Fiabilité 80%');
    expect(applyRealWording('EXAE CONSEIL')).toBe('EXAE CONSEIL');
  });

  it('applies longer phrases before their fragments', () => {
    const phrases = realWording.map(([from]) => from);
    phrases.forEach((earlier, i) => phrases.slice(i + 1).forEach(later => {
      // A later phrase must never contain an earlier one, or the earlier rule would break it first.
      expect(later.includes(earlier)).toBe(false);
    }));
  });
});
