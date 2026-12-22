import type { RealSnapshot } from './snapshot';
import { realDataPrefix } from '../../features/auth/session-store';

/**
 * Adapts the real snapshot to the dataset shape the classic scripts read from `window.HubDemoData`.
 * Rule: nothing is invented. Unknown values stay null/empty and the UI shows « Non renseigné ».
 * No fictitious mission, rating, history or reliability weight is carried over from the demo.
 */
const palette: readonly [string, string][] = [['#e8defd', '#6233a9'], ['#ffebe2', '#ad5831'], ['#e0f2ec', '#167e69'], ['#e8edf9', '#4268ac'], ['#ffe9ef', '#b24c76'], ['#f0eee0', '#8a7b30']];
function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('') || '?';
}

const industries: Record<string, string> = {
  ACCOUNTING: 'Comptabilité', MANAGEMENT_CONSULTING: 'Conseil en management', LEGAL_SERVICES: 'Services juridiques', LAW_PRACTICE: 'Cabinet d’avocats',
  FINANCIAL_SERVICES: 'Services financiers', BANKING: 'Banque', INSURANCE: 'Assurance', REAL_ESTATE: 'Immobilier', CONSTRUCTION: 'Construction',
  HOSPITAL_HEALTH_CARE: 'Santé', MEDICAL_PRACTICE: 'Pratique médicale', PHARMACEUTICALS: 'Pharmacie', EDUCATION_MANAGEMENT: 'Éducation',
  PROFESSIONAL_TRAINING_COACHING: 'Formation professionnelle', E_LEARNING: 'E-learning', INFORMATION_TECHNOLOGY_AND_SERVICES: 'Informatique et services',
  COMPUTER_SOFTWARE: 'Édition de logiciels', MARKETING_AND_ADVERTISING: 'Marketing et publicité', HUMAN_RESOURCES: 'Ressources humaines',
  STAFFING_AND_RECRUITING: 'Recrutement', RETAIL: 'Commerce de détail', WHOLESALE: 'Commerce de gros', LOGISTICS_AND_SUPPLY_CHAIN: 'Logistique',
  TRANSPORTATION_TRUCKING_RAILROAD: 'Transport', AUTOMOTIVE: 'Automobile', HOSPITALITY: 'Hôtellerie', RESTAURANTS: 'Restauration',
  FOOD_BEVERAGES: 'Agroalimentaire', NONPROFIT_ORGANIZATION_MANAGEMENT: 'Associatif', GOVERNMENT_ADMINISTRATION: 'Administration publique',
  ARCHITECTURE_PLANNING: 'Architecture', CIVIL_ENGINEERING: 'Ingénierie civile', MECHANICAL_OR_INDUSTRIAL_ENGINEERING: 'Ingénierie industrielle',
  TELECOMMUNICATIONS: 'Télécommunications', UTILITIES: 'Services publics (énergie, eau)', RENEWABLES_ENVIRONMENT: 'Énergies renouvelables',
};
/** HubSpot industry code → French label; an unknown code is shown readable, never hidden. */
/** City after a French postal code ("13 Rue d'Helios, 31240 L'Union" → "L'Union"); unknown otherwise. */
export function cityOf(address: string | null): string | null {
  const match = /\b\d{5}\s+([^,\d][^,]*)$/.exec(address?.trim() ?? '');
  return match?.[1]?.trim() || null;
}

/** Q1 status from the referential, in the Hub's ranking vocabulary. */
function ratingLabel(status: string | null): string {
  const labels: Record<string, string> = { 'N°10': 'Numéro 10', 'Back up': 'Back-up', 'Étoile montante': 'Étoile montante', 'Spécialiste': 'Spécialiste', 'À tester': 'À tester', 'En attente': 'En attente', 'Sorti du pool': 'Sorti du pool' };
  return status ? labels[status] ?? status : '';
}

export function industryLabel(code: string | null): string {
  if (!code) return '';
  return industries[code] ?? code.toLowerCase().split('_').join(' ').replace(/^./, letter => letter.toUpperCase());
}
function companyTypeLabel(code: string | null): string {
  const types: Record<string, string> = { PROSPECT: 'Prospect', PARTNER: 'Partenaire', RESELLER: 'Revendeur', VENDOR: 'Fournisseur', OTHER: 'Autre' };
  return code ? types[code] ?? code : '';
}

export function buildLegacyDataset(snapshot: RealSnapshot, userKey: string) {
  const trainers = snapshot.trainers.map(profile => {
    const [color, accent] = palette[profile.id % palette.length] ?? ['#e8defd', '#6233a9'];
    return {
      id: profile.id,
      name: profile.name,
      initials: initials(profile.name),
      city: profile.city ?? '',
      skills: [...profile.skills],
      rating: ratingLabel(profile.staffing?.statusQ1 ?? null),
      rate: profile.staffing?.dailyRateTtc ?? null,
      available: 'unknown' as const,
      color,
      accent,
      email: profile.staffing?.email ?? '',
      phone: profile.staffing?.phone ?? '',
      history: [] as string[],
      verified: [] as string[],
    };
  });
  const trainerDetails = Object.fromEntries(snapshot.trainers.map(profile => [profile.id, {
    linkedin: profile.professional?.linkedin ?? '', domain: (profile.professional?.verticals ?? []).join(', '),
    experience: profile.professional?.career ? [profile.professional.career] : [], knowledge: profile.professional?.expertise ? [profile.professional.expertise] : [...profile.skills],
    education: profile.professional?.education ? [profile.professional.education] : [], projects: profile.professional?.achievements ? [profile.professional.achievements] : [],
    strengths: [], improvements: [], nps: null, activity: profile.activity, llm: [...profile.models], redCard: false,
    phone: profile.staffing?.phone ?? '', staffing: profile.staffing ?? null,
  }]));
  // Client presentation: the professional path, never the internal staffing notes.
  // Photos come from the private photo table, as data URLs held in memory only.
  const profiles = Object.fromEntries(snapshot.trainers.filter(profile => profile.professional || profile.photo).map(profile => [profile.id, {
    photo: profile.photo?.startsWith('data:image/') ? profile.photo : undefined,
    bio: [profile.professional?.career, profile.professional?.achievements].filter(Boolean).join(' ') || undefined,
    education: profile.professional?.education ? [profile.professional.education] : undefined,
    projects: profile.professional?.achievements ? [profile.professional.achievements] : undefined,
  }]));
  // The agenda gives the address; the deal gives participants per session and the full address with the city.
  // Evaluations tied to a session are evidence it took place: such a past session counts as held.
  const evaluations = snapshot.evaluations ?? [];
  const evaluated = new Set(evaluations.filter(item => item.sessionId !== null).map(item => item.sessionId));
  const today = new Date().toISOString().slice(0, 10);
  const held = (session: { id: number; date: string; status: string }) => session.status === 'Planifiée' && evaluated.has(session.id) && session.date <= today;
  const seedSessions = snapshot.sessions.map(session => {
    const formation = snapshot.formations.find(item => item.id === session.formationId);
    return {
      ...session, status: held(session) ? 'Réalisée' : session.status, heldEvidence: held(session) ? 'Évaluations reçues' : null, start: session.start ?? '', end: session.end ?? '',
      address: session.address ?? formation?.location ?? null,
      city: session.city ?? cityOf(session.address) ?? cityOf(formation?.location ?? null) ?? '',
      people: session.people ?? formation?.participants ?? null,
      topic: session.topic ?? formation?.title ?? null,
    };
  });
  const statusLabel = { pending: 'En attente de raccordement', ok: 'Synchronisé', stale: 'Données à rafraîchir', error: 'Erreur de synchronisation' } as const;
  const sourceNames = { hubspot: 'HubSpot', notion: 'Notion', drive: 'Google Drive', 'google-calendar': 'Google Agenda', typeform: 'Typeform' } as const;
  return {
    // Per-user key under the purged prefix: never shared with the demo key or another account.
    DEMO_KEY: `${realDataPrefix}-${userKey}`,
    trainers,
    clients: snapshot.clients.map(client => ({ ...client })),
    formations: snapshot.formations.map(formation => ({ id: formation.id, clientId: formation.clientId, title: formation.title, status: formation.status, owner: 'AMO', sessionIds: [...formation.sessionIds], driveFolderLinked: formation.driveFolderLinked === true })),
    seedSessions,
    initialData: {
      sessions: seedSessions,
      proposals: [...snapshot.proposals],
      profiles,
      // Scoping outcomes recorded on the server; everything else about a call is still in-memory during the beta.
      scoping: { calls: Object.fromEntries((snapshot.scopingCalls ?? []).map(call => ['F' + call.formationId, {
        id: 'F' + call.formationId, formationId: call.formationId, status: 'done', completedOn: call.doneOn, outsideHub: call.outsideHub,
        duration: 30, proposals: [], date: call.doneOn, start: '', end: '', meet: '', notes: '', history: [], checklist: {}, trainerResponse: 'unknown', clientResponse: 'unknown',
      }])) },
      assignments: snapshot.assignments.map(assignment => {
        const session = snapshot.sessions.find(item => item.id === assignment.sessionId);
        return session && held(session) && assignment.status === 'Confirmée' ? { ...assignment, status: 'Réalisée' } : { ...assignment };
      }),
      deliverables: [
        // Trainer deliverables: versions point to the private bucket through `remote:` keys.
        ...snapshot.deliverables.map(item => {
          const versions = item.versions.map(version => ({ id: version.id, number: version.number, filename: version.filename, mimeType: version.mimeType, status: version.status, at: version.submittedAt, comment: version.comment ?? undefined, note: version.note ?? undefined, fileKey: 'remote:' + version.id, uploader: 'formateur' }));
          // Validated with Nour (22 Dec 2026): a programme or support already filed in the client's Drive answers
          // the Hub request, so the trainer is not asked again for a document the team already has.
          const open = !versions.length && item.status === 'À fournir';
          const filed = open ? snapshot.documents.filter(document => document.formationId === item.formationId && document.kind === item.kind) : [];
          if (!open || !(filed.length || item.filedInDrive)) return { id: item.id, formationId: item.formationId, sessionId: item.sessionId, trainerId: item.trainerId, type: item.kind, owner: 'formateur', status: item.status, title: item.title, dueDate: item.dueDate, versions };
          return {
            id: item.id, formationId: item.formationId, sessionId: item.sessionId, trainerId: item.trainerId, type: item.kind,
            owner: 'formateur', status: 'Validé', title: item.title, dueDate: item.dueDate, filedInDrive: true,
            versions: filed.map((document, index) => ({ number: index + 1, filename: document.title, mimeType: document.mimeType, status: 'Validé', at: document.modifiedAt ?? undefined, fileKey: 'drive:' + document.id, uploader: 'amo' })),
          };
        }),
        // Drive documents shown in mission folders once a session exists; downloads go through the authorized route.
        ...snapshot.documents.flatMap(document => {
          const sessionId = document.sessionId ?? snapshot.sessions.find(session => session.formationId === document.formationId)?.id;
          if (sessionId === undefined) return [];
          return [{ id: document.id, formationId: document.formationId, sessionId, type: document.kind, owner: 'interne', status: 'Validé', title: document.title, dueDate: null, sharedWithTrainer: document.trainerVisible, versions: [{ number: 1, filename: document.title, mimeType: document.mimeType, status: 'Validé', at: document.modifiedAt ?? undefined, fileKey: 'drive:' + document.id, uploader: 'amo' }] }];
        }),
      ],
      availability: [...snapshot.availability],
      activity: [],
      sync: (Object.keys(sourceNames) as (keyof typeof sourceNames)[]).map(source => ({
        name: sourceNames[source],
        status: statusLabel[snapshot.sources[source].state],
        lastSuccessAt: snapshot.sources[source].lastSuccessAt,
      })),
    },
    trainerDetails,
    // Only what the sources provide; empty strings render as « Non renseigné ».
    clientDetails: Object.fromEntries(snapshot.clients.map(client => {
      const formation = snapshot.formations.find(item => item.clientId === client.id);
      const contacts = (snapshot.contacts ?? []).filter(contact => contact.clientId === client.id).map(contact => ({ ...contact }));
      // Header shortcuts call or write to the deal contact first, then to the first reachable interlocutor.
      const primary = contacts.find(contact => contact.dealContact) ?? contacts[0];
      const phone = (primary?.phone ? primary : contacts.find(contact => contact.phone))?.phone ?? '';
      const email = (primary?.email ? primary : contacts.find(contact => contact.email))?.email ?? '';
      const profile = (snapshot.clientProfiles ?? []).find(item => item.clientId === client.id);
      return [client.id, {
        industry: industryLabel(profile?.industry ?? null), employees: profile?.employeesCompany ?? null, employeesDeclared: profile?.employeesDeclared ?? null,
        domain: profile?.domain ?? '', website: profile?.website ?? '', linkedin: profile?.linkedin ?? '', type: companyTypeLabel(profile?.companyType ?? null),
        foundedYear: profile?.foundedYear ?? null, description: profile?.description ?? '',
        address: profile?.address ?? '', postalCode: profile?.postalCode ?? '', city: profile?.city ?? '', region: profile?.region ?? '', country: profile?.country ?? '',
        owner: profile?.owner ?? '', lastActivityAt: profile?.lastActivityAt ?? null, lastContactedAt: profile?.lastContactedAt ?? null, hubspotUrl: profile?.hubspotUrl ?? '',
        trainingAddress: formation?.location ?? '', contact: primary?.name ?? '', phone, email, contacts, hubspot: 'Synchronisé depuis HubSpot', notesTrainer: '',
      }];
    })),
    realDocuments: snapshot.documents.map(document => ({ ...document })),
    // Average of the answers tied to the session; not public until an AMO reviews them.
    missionRatings: Object.fromEntries(snapshot.assignments.filter(assignment => evaluated.has(assignment.sessionId)).map(assignment => {
      const answers = evaluations.filter(item => item.sessionId === assignment.sessionId);
      const average = (values: (number | null)[]) => { const valid = values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value)); return valid.length ? valid.reduce((sum, value) => sum + value, 0) / valid.length : null; };
      return [assignment.id, { nps: average(answers.map(item => item.recommendation)), formation5: average(answers.map(item => item.rating5)), public: false,
        npsCount: answers.filter(item => item.recommendation !== null).length, formationCount: answers.filter(item => item.rating5 !== null).length, source: 'Typeform' }];
    })),
    realEvaluations: evaluations,
    proposedReliabilityWeights: null,
    historyScenarios: [],
    feedbackDemoSources: {},
  };
}
