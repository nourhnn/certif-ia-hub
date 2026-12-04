type EventTime = { start?: string | null; end?: string | null };

const minimumDisplayMinutes = 40;

function readMinutes(time: string | null | undefined): number {
  if (!time || !/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(time)) return NaN;
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function buildPlanningTimeline<T extends EventTime>(days: readonly (readonly T[])[]) {
  let first = 8 * 60;
  let last = 19 * 60;
  const columns = days.map(events => {
    const untimed: T[] = [];
    const timed = events.flatMap(event => {
      const start = readMinutes(event.start);
      const end = readMinutes(event.end);
      if (!(end > start)) {
        untimed.push(event);
        return [];
      }
      const displayEnd = Math.max(end, start + minimumDisplayMinutes);
      first = Math.min(first, start);
      last = Math.max(last, displayEnd);
      return [{ event, start, end, displayEnd }];
    }).sort((a, b) => a.start - b.start || b.end - a.end);

    const laneEnds: number[] = [];
    const placements = timed.map(interval => {
      const available = laneEnds.findIndex(end => end <= interval.start);
      const lane = available === -1 ? laneEnds.length : available;
      laneEnds[lane] = interval.displayEnd;
      return { ...interval, lane };
    });
    return { placements, untimed, laneCount: Math.max(1, laneEnds.length) };
  });
  const firstHour = Math.floor(first / 60);
  const hourCount = Math.ceil(last / 60) - firstHour;
  return { columns, firstHour, hourCount };
}
