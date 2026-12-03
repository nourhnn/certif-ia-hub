import { describe, expect, it } from 'vitest';
import { parisInstant } from '../../src/domain/dates';
import { isProposalExpired, proposalDeadline, proposalReminders, trainerProposals } from '../../src/domain/proposals';
import { safeDepositLink, depositStatus, depositFormats, depositRequiresNote } from '../../src/domain/deliverable-workflow';
import { scopingNoteReminders, scopingTiming } from '../../src/domain/scoping';

const now = Date.parse('2026-03-01T10:00:00Z');

describe('staffing', () => {
  it('projects sent offers and recipient-specific history only', () => {
    const rows = [
      { trainerId: 1, status: 'Brouillon', sent: true },
      { trainerId: 1, status: 'Autorisée à l’envoi', sent: false },
      { trainerId: 1, status: 'Envoyée', sent: true },
      { trainerId: 1, status: 'Refusée', sent: true },
      { trainerId: 2, status: 'Envoyée', sent: true },
    ] as const;
    expect(trainerProposals(rows, 1)).toEqual({ active: [rows[2]], history: [rows[3]] });
  });

  it.each([['2026-04-01',120],['2026-03-31',72],['2026-03-16',72],['2026-03-15',48],['2026-03-09',48],['2026-03-08',24],['2026-03-05',24],['2026-03-04',12],['2026-03-03',12],['2026-03-02',4]])(
    'recommends the correct period for %s', (date, hours) => {
      expect(proposalDeadline({date, start:'12:00'},now)).toMatchObject({recommendedHours:hours});
    },
  );

  it('requires an urgent override and rejects a deadline at the start', () => {
    const session = { date: '2026-03-01', start: '12:00' };
    expect(proposalDeadline(session, now)).toHaveProperty('error');
    expect(proposalDeadline(session, now, 1)).toHaveProperty('error');
    expect(proposalDeadline(session, now, 0.5)).toMatchObject({ expiresAt: '2026-03-01T10:30:00.000Z' });
    expect(isProposalExpired({ expiresAt: '2026-03-01T10:30:00.000Z' }, now + 1800000)).toBe(true);
  });

  it('recognizes the reminder thresholds and closes them after a response', () => {
    const proposal = { sent: true, status: 'Envoyée', sentAt: new Date(now).toISOString(), expiresAt: new Date(now+4000).toISOString() } as const;
    expect(proposalReminders(proposal,now+1999)).toEqual({ pwa:false, whatsApp:false });
    expect(proposalReminders(proposal,now+2000)).toEqual({ pwa:true, whatsApp:false });
    expect(proposalReminders(proposal,now+3000)).toEqual({ pwa:true, whatsApp:true });
    expect(proposalReminders({...proposal,status:'Refusée'},now+3000)).toEqual({ pwa:false, whatsApp:false });
    expect(proposalReminders(proposal,now+4000)).toEqual({ pwa:false, whatsApp:false });
  });
});

describe('cadrage et livrables', () => {
  it('separates late handoff and impossibility from a completed call', () => {
    const first = { date: '2026-03-29', start: '09:00' };
    const at = Date.parse('2026-03-29T07:00:00Z');
    expect(scopingTiming(first,{status:'confirmed',handoffDate:'2026-03-16'},at)).toMatchObject({
      dueOn:'2026-03-15', lateOnboarding:true, timing:'Impossible avant formation',
    });
    expect(scopingTiming(first,{status:'done',completedOn:'2026-03-16'},at).timing).toBe('Réalisé en retard');
  });

  it('handles the Paris clock change', () => {
    expect(parisInstant('2026-03-29','02:30')).toBeNull();
    expect(parisInstant('2026-03-29','09:00')).toBe(Date.parse('2026-03-29T07:00:00Z'));
    expect(parisInstant('2026-10-25','02:30')).toBe(Date.parse('2026-10-25T00:30:00Z'));
  });

  it('restricts links and enforces the common review policy', () => {
    expect(safeDepositLink('javascript:alert(1)')).toBeNull();
    expect(safeDepositLink('https://user:password@example.test/doc')).toBeNull();
    expect(safeDepositLink('https://example.test/doc')).toBe('https://example.test/doc');
    expect(depositStatus('SUPPORT',false)).toBe('Déposé');
    expect(depositStatus('PHOTOS')).toBe('Validé');
  });
});

describe('échéances calendaires', () => {
  it('keeps weekends and public holidays in calendar offsets', async () => {
    const { milestoneDate } = await import('../../src/domain/deadlines');
    expect(milestoneDate('program','2026-05-08','2026-05-11')).toBe('2026-05-01');
    expect(milestoneDate('report','2026-05-08','2026-05-11')).toBe('2026-05-18');
    expect(milestoneDate('scoping','2026-03-29','2026-03-30')).toBe('2026-03-15');
  });

  it('transitions at local day boundaries across daylight saving', async () => {
    const { deadlineUrgency } = await import('../../src/domain/deadlines');
    expect(deadlineUrgency('2026-03-29',Date.parse('2026-03-27T23:00:00Z'))).toBe('watch');
    expect(deadlineUrgency('2026-03-29',Date.parse('2026-03-28T23:00:00Z'))).toBe('today');
    expect(deadlineUrgency('2026-03-29',Date.parse('2026-03-29T22:00:00Z'))).toBe('critical');
  });
});

it('waits until a late call actually ends before reminding the owner', () => {
  const call = { status: 'done', date: '2026-03-29', end: '19:30' };
  expect(scopingNoteReminders(call, Date.parse('2026-03-29T17:29:00Z'))).toEqual({ trainer:false, amo:false });
  expect(scopingNoteReminders(call, Date.parse('2026-03-29T17:30:00Z'))).toEqual({ trainer:true, amo:false });
  expect(scopingNoteReminders(call, Date.parse('2026-03-29T22:00:00Z'))).toEqual({ trainer:true, amo:true });
  expect(scopingNoteReminders({...call, noteStatus:'submitted'}, Date.parse('2026-03-29T22:00:00Z'))).toEqual({ trainer:false, amo:false });
});

it('preserves standard deposit rules and explicit complementary exceptions', () => {
  expect(depositFormats('CADRAGE')).toContain('note');
  expect(depositFormats('RETOUR')).toContain('note');
  expect(depositFormats('PHOTOS')).toEqual(['file']);
  expect(depositRequiresNote('PHOTOS')).toBe(false);
  expect(depositRequiresNote('SUPPORT', true)).toBe(true);
  expect(depositRequiresNote('COMPLEMENT')).toBe(true);
  expect(depositRequiresNote('COMPLEMENT', true)).toBe(false);
});
