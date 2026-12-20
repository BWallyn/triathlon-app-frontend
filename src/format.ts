import type { Sport } from "./api";

export const SPORT_LABEL: Record<Sport, string> = {
  swim: "Swim",
  bike: "Bike",
  run: "Run",
  other: "Other",
};

export const hm = (seconds: number) => {
  const m = Math.round(seconds / 60);
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}`;
};

export const km = (m: number | null) => (m == null ? null : `${(m / 1000).toFixed(1)} km`);

export const dayLabel = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/** Date-only strings (YYYY-MM-DD): formatted in UTC so the day never shifts. */
export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export const todayIso = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

const DAY_MS = 86_400_000;
const utc = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);

/** Whole days from `from` to `iso` (both YYYY-MM-DD); negative when `iso` is in the past. */
export const daysUntil = (iso: string, from: string) => Math.round((utc(iso) - utc(from)) / DAY_MS);

/** Monday (YYYY-MM-DD) of the week containing `iso`. */
export const mondayOf = (iso: string) =>
  new Date(utc(iso) - ((new Date(utc(iso)).getUTCDay() + 6) % 7) * DAY_MS).toISOString().slice(0, 10);

/** Date-only strings (YYYY-MM-DD): "Mon, 21 Dec", formatted in UTC so the day never shifts. */
export const weekdayDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export const MISSING_LABEL: Record<string, string> = {
  hr_max: "Max HR",
  hr_rest: "Resting HR",
  lthr: "Threshold HR",
  trimp_b: "TRIMP coefficient",
  ftp_w: "Trainer FTP",
};
