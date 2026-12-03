import { shiftDate, toISO } from '../../domain/dates';

export type CalendarView = 'day' | 'week' | 'month';

export function moveCalendarDate(isoDate: string, view: CalendarView, direction: number): string {
  if (view === 'month') {
    const date = new Date(isoDate + 'T12:00:00');
    return toISO(new Date(date.getFullYear(), date.getMonth() + direction, 1, 12));
  }
  return shiftDate(isoDate, direction * (view === 'day' ? 1 : 7));
}
