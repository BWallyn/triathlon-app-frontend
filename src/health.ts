import type { Wellness } from "./api";

export type Metric =
  | "resting_hr" | "hrv_ms" | "sleep_hours" | "body_battery"
  | "motivation" | "soreness" | "sleep_quality" | "fatigue" | "stress";
export const METRIC_KEYS: Metric[] = [
  "resting_hr", "hrv_ms", "sleep_hours", "body_battery",
  "motivation", "soreness", "sleep_quality", "fatigue", "stress",
];

export type HealthPoint = { day: string } & Record<Metric, number | null> & Record<`${Metric}_7`, number | null>;

const DAY = 86_400_000;
const toMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

export const addDays = (iso: string, n: number) => new Date(toMs(iso) + n * DAY).toISOString().slice(0, 10);

const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;

/**
 * One point per calendar day in the window (missing days stay null so gaps show as gaps).
 * `<metric>_7` is the trailing 7-day mean, only when at least 3 readings exist in those 7 days.
 */
export function buildHealth(rows: Wellness[], endDay: string, days: number): HealthPoint[] {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const out: HealthPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = addDays(endDay, -i);
    const r = byDay.get(day);
    const p = { day } as HealthPoint;
    for (const m of METRIC_KEYS) {
      p[m] = r?.[m] ?? null;
      const win: number[] = [];
      for (let j = 0; j < 7; j++) {
        const v = byDay.get(addDays(day, -j))?.[m];
        if (v != null) win.push(v);
      }
      p[`${m}_7` as `${Metric}_7`] = win.length >= 3 ? avg(win) : null;
    }
    out.push(p);
  }
  return out;
}

/** Latest reading, 7-day mean (>= 3 readings) and 30-day baseline (>= 5 readings), ending at endDay. */
export function summarize(rows: Wellness[], m: Metric, endDay: string) {
  const vals = rows.filter((r) => r[m] != null && r.day <= endDay).sort((a, b) => (a.day < b.day ? 1 : -1));
  const latest = vals[0] ? { day: vals[0].day, value: vals[0][m] as number } : null;
  const within = (n: number) => vals.filter((r) => r.day >= addDays(endDay, -(n - 1))).map((r) => r[m] as number);
  const w7 = within(7);
  const w30 = within(30);
  return {
    latest,
    mean7: w7.length >= 3 ? avg(w7) : null,
    mean30: w30.length >= 5 ? avg(w30) : null,
  };
}
