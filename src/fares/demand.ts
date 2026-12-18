// How busy a city's roads and ride apps usually are at a given time. Used to
// stretch driving times for traffic and to widen the price range when Uber
// and Lyft are likely to surge. These are rules of thumb, not live data, so
// adjust them as fare reports come in.

export type DemandLevel = 'quiet' | 'normal' | 'busy';

const EDMONTON_TIME_ZONE = 'America/Edmonton';

function localDayAndHour(when: Date, timeZone: string): { day: number; hour: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    weekday: 'short',
    hour: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(when);
  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 12);
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekday.slice(0, 3));
  return { day, hour };
}

/** How busy it is at `when`, by the local clock of the market's time zone. */
export function demandLevel(when: Date, timeZone: string = EDMONTON_TIME_ZONE): DemandLevel {
  const { day, hour } = localDayAndHour(when, timeZone);
  const weekday = day >= 1 && day <= 5;
  // Bar close: Friday and Saturday nights, running past midnight.
  const lateWeekend =
    ((day === 5 || day === 6) && hour >= 22) || ((day === 6 || day === 0) && hour < 3);
  // Friday's afternoon rush starts an hour early.
  const eveningStart = day === 5 ? 15 : 16;
  const rushHour = weekday && ((hour >= 7 && hour < 9) || (hour >= eveningStart && hour < 18));
  if (lateWeekend || rushHour) return 'busy';
  if (hour >= 1 && hour < 6) return 'quiet';
  return 'normal';
}

/** How much longer than empty-road time a city trip takes. */
export function trafficFactor(level: DemandLevel): number {
  return { quiet: 1.05, normal: 1.15, busy: 1.35 }[level];
}

/** Multipliers on an Uber or Lyft estimate for the likely price range. */
export function rideshareBand(level: DemandLevel): { low: number; high: number } {
  return {
    // Real fares run from about 18% under the typical price (a quiet Sunday
    // evening) to 25% over it, before any surge.
    quiet: { low: 0.82, high: 1.15 },
    normal: { low: 0.82, high: 1.25 },
    // Busy prices already include the expected surge (see expectedSurge).
    busy: { low: 0.83, high: 1.5 },
  }[level];
}

/**
 * How much Uber and Lyft usually charge over their normal price at this level
 * of demand. Busy times (rush hours, Friday afternoons, bar close) usually
 * carry some surge: a real Friday 3:40 pm Edmonton fare was $29 for a trip
 * that cost $19.93 on a quiet Sunday evening.
 */
export function expectedSurge(level: DemandLevel): number {
  return { quiet: 1, normal: 1, busy: 1.15 }[level];
}
