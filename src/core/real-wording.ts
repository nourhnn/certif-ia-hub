/**
 * Real-data mode wording. Legacy screens were written for the demo; on real data a label must never
 * call real records fictitious, and a notice about unsent messages must stay true without "démo".
 * Ordered: longer, more specific phrases first. Exact substrings only.
 */
export const realWording: readonly (readonly [string, string])[] = [
  ['Toutes les modifications et propositions sont enregistrées uniquement dans cette démo. Google Agenda, HubSpot, Google Meet et les envois de messages ne sont pas connectés.', 'Pendant la bêta, seul « Call déjà réalisé hors Hub » est enregistré côté serveur. Les autres modifications des calls sont perdues au rechargement. Aucun message n’est envoyé.'],
  ['Données de démonstration locales : une synchronisation serveur sera nécessaire pour partager les confirmations entre appareils et envoyer de vraies notifications.', 'Pendant la bêta, les confirmations ne sont pas encore partagées entre appareils et aucune notification n’est envoyée.'],
  [' dans cette démonstration locale', ''],
  [' (démonstration locale, sans push externe)', ' (sans push externe)'],
  ['Rappel PWA puis WhatsApp 48 h après : démonstration uniquement', 'Relances à faire manuellement pendant la bêta'],
  ['Démonstration locale', 'Bêta · enregistrement partiel'],
  ['FICHE FORMATION · DONNÉES FICTIVES', 'FICHE FORMATION'],
  // Validated with Nour (15 Dec 2026): the /5 rating grades the trainer; the /10 score is the training NPS.
  ['Note de formation', 'Note formateur'],
  ['note de formation', 'note formateur'],
  ['FICHE SESSION · EXEMPLE FICTIF', 'FICHE SESSION'],
  ['Démo locale · données et actions fictives', 'Bêta privée · données réelles'],
  ['Version 1.0 · projet à valider · mode démonstration actif', 'Bêta privée · données réelles'],
  ['Données de démonstration · Rapport autonome', 'Rapport autonome'],
  ['Échantillon fictif, ne sert pas à évaluer des personnes réelles', 'Évaluations : source Typeform en attente'],
  ['Évaluations communicables — données fictives', 'Évaluations communicables'],
  ['Score fictif illustratif — calcul métier non validé', 'Score indicatif — calcul métier non validé'],
  ['Pool Numéro 10 (référentiel fictif)', 'Pool Numéro 10'],
  ['Google Drive et Agenda non connectés dans la démo', 'Agenda en attente de raccordement'],
  ['Fichier de démonstration · téléchargement indisponible', 'Fichier indisponible'],
  ['Apparence et profil de démonstration', 'Apparence et profil'],
  ['Profil de démonstration', 'Profil'],
  ['Version de démonstration', 'Bêta privée'],
  ['Espace de démonstration', 'Bêta privée'],
  ['Mode démonstration', 'Bêta privée'],
  ['Données HubSpot simulées', 'Données HubSpot'],
  ['Agenda simulé', 'Agenda'],
  ['Envoi simulé — aucun message réel', 'Aucun message n’est envoyé par le Hub pendant la bêta'],
  ['Envoi simulé enregistré.', 'Action notée dans le Hub. Aucun message n’est envoyé.'],
  ['Envoi simulé à déclencher', 'Relance à faire manuellement'],
  ['Automatisation simulée — aucun envoi', 'Aucun envoi automatique pendant la bêta'],
  ['Notification PWA simulée · aucun push réel', 'Aucune notification push pendant la bêta'],
  ['Rappel PWA simulé', 'Rappel à faire manuellement'],
  ['Autorisation humaine simulée', 'Autorisation humaine'],
  ['Affectation confirmée en démonstration.', 'Affectation confirmée.'],
  ['Affectation confirmée (démo)', 'Affectation confirmée'],
  ['Sélection des candidats, propositions et affectations de démonstration.', 'Sélection des candidats, propositions et affectations.'],
  ['non lue(s) · historique de démonstration', 'non lue(s)'],
  ['Taux de réponse (propositions démo)', 'Taux de réponse aux propositions'],
  ['propositions démo)', 'propositions)'],
  ['AMO (démonstration)', 'AMO'],
  ['Visible uniquement dans l’espace AMO de cette démonstration.', 'Visible uniquement dans l’espace AMO.'],
  ['Aucune observation enregistrée dans cette démo.', 'Aucune observation enregistrée.'],
  ['Synthèse indisponible dans la démo', 'Synthèse indisponible pendant la bêta'],
  ['Annuler ce call dans la démo ?', 'Annuler ce call ?'],
  ['Annuler cette session dans la démonstration ?', 'Annuler cette session ?'],
  ['Session annulée en démonstration', 'Session annulée'],
  ['Sessions restantes annulées en démonstration', 'Sessions restantes annulées'],
  ['Enregistrer les modifications (démo)', 'Enregistrer les modifications'],
  ['Report de session (démo)', 'Report de session'],
  ['Modification de session démo', 'Modification de session'],
  ['Retour envoyé à l’AMO dans cette démo.', 'Retour transmis à l’AMO.'],
  ['Premier rappel déjà envoyé dans la démo', 'Premier rappel déjà noté'],
  ['Rappel push (démo)', 'Rappel'],
  ['Revérifier (démo)', 'Revérifier'],
  ['Tester 48 h (démo)', 'Tester 48 h'],
  ['Valider (démo)', 'Valider'],
  ['Reçu — démo', 'Reçu'],
  ['État de démo', 'État'],
  ['/10 · démo', '/10'],
  ['% · démo', '%'],
  [' (démo)', ''],
  ['Données fictives', 'Données réelles'],
];

export function applyRealWording(text: string): string {
  if (!/d[ée]mo|fictif|fictive|simul|note de formation/i.test(text)) return text;
  let result = text;
  for (const [from, to] of realWording) if (result.includes(from)) result = result.split(from).join(to);
  return result;
}

/** Rewrites visible text and accessible labels under a root, in real-data mode only. */
export function rewriteRealWording(root: ParentNode): void {
  const doc = (root as Node).ownerDocument ?? (root as Document);
  const walker = doc.createTreeWalker(root as Node, 4 /* NodeFilter.SHOW_TEXT */);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const value = node.nodeValue ?? '';
    const next = applyRealWording(value);
    if (next !== value) node.nodeValue = next;
  }
  for (const element of (root as Element).querySelectorAll?.('[title],[aria-label],[placeholder]') ?? []) {
    for (const attribute of ['title', 'aria-label', 'placeholder']) {
      const value = element.getAttribute(attribute);
      if (value) {
        const next = applyRealWording(value);
        if (next !== value) element.setAttribute(attribute, next);
      }
    }
  }
}
