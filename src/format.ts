import type { Sport } from "./api";

export const SPORT_LABEL: Record<Sport, string> = {
  swim: "Natation",
  bike: "Vélo",
  run: "Course",
  other: "Autre",
};

export const hm = (seconds: number) => {
  const m = Math.round(seconds / 60);
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
};

export const km = (m: number | null) => (m == null ? null : `${(m / 1000).toFixed(1)} km`);

export const dayLabel = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });

export const todayIso = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

export const MISSING_LABEL: Record<string, string> = {
  hr_max: "FC max",
  hr_rest: "FC repos",
  lthr: "FC au seuil",
  trimp_b: "coefficient TRIMP",
  ftp_w: "FTP home trainer",
};
