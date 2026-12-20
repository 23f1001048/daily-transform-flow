import { diffDays, range, shift, weekStart } from "./dates";

export function consistencyPeriod(start: string, end: string, today: string) {
  const days = range(start, diffDays(end, start) + 1);
  // Also fetch the existing seven-day dots and current calendar week independently.
  const queryStart = [start, shift(today, -6), weekStart(today)].sort()[0] ?? start;
  const queryEnd = end > today ? end : today;
  return { start, end, days, length: days.length, queryStart, queryEnd };
}

export function inConsistencyPeriod<T extends { log_date: string }>(rows: T[], start: string, end: string) {
  return rows.filter((row) => row.log_date >= start && row.log_date <= end);
}

export function habitConsistencyLabel(days: string[], completedDates: string[], isDue: (date: string) => boolean, weeklyTarget: number | null, today: string) {
  const completed = new Set(completedDates);
  const count = days.filter((d) => completed.has(d)).length;
  if (weeklyTarget !== null) {
    const thisWeek = [...completed].filter((d) => d >= weekStart(today) && d <= today).length;
    return `${thisWeek}/${weeklyTarget} this week · ${count} in ${days.length}d`;
  }
  const dueDays = days.filter(isDue);
  const done = dueDays.filter((d) => completed.has(d)).length;
  return `${dueDays.length ? Math.round((done / dueDays.length) * 100) : 0}% of due days (${days.length}d)`;
}