import type { ReadinessResponse } from "../api";
import { useResource } from "../hooks";
import { DERIVED, GARMIN, MANUAL } from "../theme";
import Big from "./Big";
import Card, { type Tone } from "./Card";
import Ring from "./Ring";

const ZONE: Record<string, { label: string; tone: Tone }> = {
  key: { label: "Key session possible", tone: "ok" },
  maintain: { label: "Maintain, no added intensity", tone: "warn" },
  easy: { label: "Go easy or swap for easy", tone: "bad" },
};

const COMP: Record<string, string> = {
  hrv: "HRV (7-day avg)",
  rhr: "Resting HR",
  sleep: "Sleep",
  subj: "How you feel",
  load: "Training load",
};

const FLAG: Record<string, string> = {
  autonomic_conflict: "HRV low and resting HR high: two signals agree, score capped at 40.",
  high_soreness: "Soreness at 4/5 or more. If pain persists, see a health professional.",
  short_night: "Less than 4 h last night: score capped at 60.",
  low_sleep_3d: "Average of the last 3 nights under 7 h (information only, not in the score).",
};

const sign = (z: number) => `${z > 0 ? "+" : z < 0 ? "−" : ""}${Math.abs(z).toFixed(1)}`;

/** Readiness: 0–100 vs your own baseline. Estimated, not a measurement. */
export default function ReadinessCard({ onUnauthorized }: { onUnauthorized: () => void }) {
  const { data, error } = useResource<ReadinessResponse>("/readiness", onUnauthorized);
  const r = data?.today;
  const z = r?.zone ? ZONE[r.zone] : undefined;

  return (
    <Card title="Readiness" cols={2} tag={z?.label ?? (r ? "Not enough data" : undefined)} tone={z?.tone} source={`${GARMIN} · ${MANUAL} · ${DERIVED}`}>
        {error && <p className="error">{error}</p>}
        {r && (
        <div className="readiness">
            {r.score != null ? (
            <Ring value={r.score} max={100} size={112} stroke={9} tip={`Estimated readiness ${r.score} / 100 (50 = your usual state)`}>
                <Big value={r.score} />
            </Ring>
            ) : (
            <p className="muted">HRV needs 20+ days of baseline ({r.hrv_baseline_days} so far).</p>
            )}
            <ul className="kv">
            {Object.entries(r.components).map(([k, v]) => (
                <li key={k}>
                <span>{COMP[k]}</span>
                <span className="num">{v == null ? "n/a" : sign(v)}</span>
                </li>
            ))}
            </ul>
        </div>
        )}
        {r && r.flags.length > 0 && (
        <ul className="flags">
            {r.flags.map((f) => (
            <li key={f}>{FLAG[f] ?? f}</li>
            ))}
        </ul>
        )}
    </Card>
  );
}