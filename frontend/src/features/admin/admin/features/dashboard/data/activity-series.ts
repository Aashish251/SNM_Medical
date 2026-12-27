import { format, startOfDay, startOfMonth, subDays, subMonths } from "date-fns";

export function activitySeries(dates: readonly (string | undefined)[], period: "day" | "month", today = new Date()) {
  const monthly = period === "month";
  const length = monthly ? 12 : 7;
  const keyFormat = monthly ? "yyyy-MM" : "yyyy-MM-dd";
  const first = monthly ? startOfMonth(today) : startOfDay(today);
  const counts = new Map<string, number>();
  for (const value of dates) {
    if (!value) continue;
    const key = value.slice(0, monthly ? 7 : 10);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from({ length }, (_, index) => {
    const offset = length - index - 1;
    const date = monthly ? subMonths(first, offset) : subDays(first, offset);
    return { name: format(date, monthly ? "MMM yy" : "EEE"), count: counts.get(format(date, keyFormat)) ?? 0 };
  });
}
