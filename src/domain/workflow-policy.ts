export const proposalResponseHours = [
  { minimumDays: 31, hours: 120 },
  { minimumDays: 15, hours: 72 },
  { minimumDays: 8, hours: 48 },
  { minimumDays: 4, hours: 24 },
  { minimumDays: 2, hours: 12 },
  { minimumDays: 1, hours: 4 },
] as const;

export const proposalReminderFraction = { pwa: 0.5, whatsApp: 0.75 } as const;

export const formationMilestoneOffsets = {
  audit: -28,
  scoping: -14,
  program: -7,
  support: -3,
  goAhead: -3,
  finalChecks: -1,
  questionnaire: 0,
  photos: 0,
  debrief: 1,
  report: 7,
} as const;

export const scopingRiskDays = 3;

export const scopingReminderTime = '18:00';
