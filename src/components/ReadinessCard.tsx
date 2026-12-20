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
    <Card title="Readiness" tag={z?.label ?? (r ? "Not enough data" : undefined)} tone={z?.tone} source={`${GARMIN} · ${MANUAL} · ${DERIVED}`}>
      {error && <p className="error">{error}</p>}
      {r && r.score != null ? (
        <div className="center">
          <Ring value={r.score} max={100} tip={`Estimated readiness ${r.score} / 100 (50 = your usual state)`}>
            <Big value={r.score} />
          </Ring>
        </div>
      ) : (
        r && (
          <>
            <div className="big num">—</div>
            <p className="muted">Needs at least 3 components, including HRV with 20+ days of baseline ({r.hrv_baseline_days} so far).</p>
          </>
        )
      )}
      {r && (
        <ul className="notes">
          {Object.entries(r.components).map(([k, v]) => (
            <li key={k}>
              <b>{COMP[k]}</b>
              <span className="num">{v == null ? "not available" : `${sign(v)} vs your usual`}</span>
            </li>
          ))}
        </ul>
      )}
      {r?.flags.map((f) => (
        <p key={f} className="muted">{FLAG[f] ?? f}</p>
      ))}
    </Card>
  );
}