import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { mapInternal, mapProfessional } = require('../../server/import/notion.cjs');
const rich = (text: string) => [{ plain_text: text }];

const page = { id: '430c6d0e-b96e-8109-81d2-c6273904481e', properties: {
  'Statut Q1 2027': { select: { name: 'N°10' } }, Email: { email: 'Alpha@Perso.test' }, 'Téléphone': { phone_number: '06 00 00 00 00' },
  'TJM TTC': { number: 1000 }, Provenance: { rich_text: rich('Reco') }, 'Repères staffing': { rich_text: rich('Généraliste fictif') },
  'Décision Q1': { rich_text: rich('Profil majeur') }, 'À confirmer': { rich_text: [] }, 'Classement Q4 source': { rich_text: rich('N°10') },
  'Missions source': { number: 4 }, 'Note source': { number: 8.5 }, LinkedIn: { url: 'https://www.linkedin.com/in/fictif/' },
  'Verticales Q1': { multi_select: [{ name: 'IA généraliste' }] },
} };

describe('trainer details from Notion', () => {
  it('keeps staffing data as written, without converting historical figures', () => {
    expect(mapInternal(page, 2, 'now')).toEqual({ trainer_id: 2, status_q1: 'N°10', email: 'alpha@perso.test', phone: '06 00 00 00 00', daily_rate_ttc: 1000,
      provenance: 'Reco', staffing_notes: 'Généraliste fictif', decision_q1: 'Profil majeur', to_confirm: null, historic_rank: 'N°10', historic_missions: 4, historic_note: 8.5, source_observed_at: 'now' });
  });

  it('reads only the « Profil professionnel » section for the professional profile', () => {
    const blocks = [
      { type: 'heading_2', heading_2: { rich_text: rich('Décision pour le Q1 2027') } },
      { type: 'bulleted_list_item', bulleted_list_item: { rich_text: rich('Parcours · Ne doit pas être repris') } },
      { type: 'heading_2', heading_2: { rich_text: rich('Profil professionnel · 10 décembre 2026') } },
      { type: 'bulleted_list_item', bulleted_list_item: { rich_text: rich('Parcours · Data analyst fictif.') } },
      { type: 'bulleted_list_item', bulleted_list_item: { rich_text: rich('Formation et certifications · Licence fictive.') } },
      { type: 'bulleted_list_item', bulleted_list_item: { rich_text: rich('Expertises · SQL, Excel.') } },
      { type: 'bulleted_list_item', bulleted_list_item: { rich_text: rich('Projets et références · Coach IA fictif.') } },
      { type: 'heading_2', heading_2: { rich_text: rich('Contact et conditions') } },
      { type: 'bulleted_list_item', bulleted_list_item: { rich_text: rich('Email : secret@perso.test') } },
    ];
    expect(mapProfessional(page, blocks, 2, 'now')).toEqual({ trainer_id: 2, career: 'Data analyst fictif.', education: 'Licence fictive.', expertise: 'SQL, Excel.',
      achievements: 'Coach IA fictif.', linkedin: 'https://www.linkedin.com/in/fictif/', verticals: ['IA généraliste'], source_observed_at: 'now' });
  });
});
