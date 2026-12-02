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
