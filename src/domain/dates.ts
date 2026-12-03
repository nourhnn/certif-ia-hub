import type { ISODate } from './types';

export function toISO(date: Date): ISODate {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function shiftDate(date: ISODate, days: number): ISODate {
  const d = new Date(date+'T12:00:00');
  d.setDate(d.getDate()+days);
  return toISO(d);
}
export function parisToday(date = new Date()): ISODate {
  const parts = new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
  const part = (type: string) => parts.find(x=>x.type===type)?.value;
  return [part('year'),part('month'),part('day')].join('-');
}

export function fmtDate(date: string | null | undefined, opts: Intl.DateTimeFormatOptions = {day:'numeric',month:'short',year:'numeric'}): string {
  if(!date)return 'Date inconnue';
  return new Date(date+'T12:00:00').toLocaleDateString('fr-FR',opts);
}
export function weekStart(date: string): Date {
  const d=new Date(date+'T12:00:00'), day=(d.getDay()+6)%7;
  d.setDate(d.getDate()-day);
  return d;
}

const parisWallClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Paris',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

/** Returns the earlier instant for repeated wall times and rejects skipped times. */
export function parisInstant(date: ISODate, time: string): number | null {
  const wallTime = date + ' ' + time;
  const nominal = Date.parse(date + 'T' + time + ':00Z');
  if (!Number.isFinite(nominal)) return null;
  const offsets = [-86400000, 0, 86400000].map((delta) => {
    const sample = nominal + delta;
    return Date.parse(parisWallClock.format(sample).replace(' ', 'T') + ':00Z') - sample;
  });
  const matches = offsets.map((offset) => nominal - offset)
    .filter((instant) => parisWallClock.format(instant) === wallTime);
  return matches.length ? Math.min(...matches) : null;
}

export function calendarDaysBetween(from: ISODate, to: ISODate): number {
  return (Date.parse(to) - Date.parse(from)) / 86400000;
}
