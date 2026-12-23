import { useMemo, useState } from "react";
import type { Wellness } from "../api";
import Big from "../components/Big";
import Card from "../components/Card";
import Head from "../components/Head";
import { HRV, MOTIVATION, RHR, SLEEP, SLEEP_QUALITY, SORENESS, STRESS, Trend, fmtMetric } from "../components/HealthTrend";
import Ring from "../components/Ring";
import Seg from "../components/Seg";
import { dayLabel, hm, shortDate, todayIso } from "../format";
import { buildHealth, summarize } from "../health";
import { useResource } from "../hooks";
import { useReducedMotion } from "../motion";
import { MANUAL } from "../theme";
import Morning from "./Morning";
import BodyCards from "../components/BodyCards";

export default function Health({ onUnauthorized }: { onUnauthorized: () => void }) {
  const reduced = useReducedMotion();
  const wellness = useResource<Wellness[]>("/wellness?days=90", onUnauthorized);
  const [win, setWin] = useState<14 | 30 | 90>(30);

  const today = todayIso();
  const rows = useMemo(() => wellness.data ?? [], [wellness.data]);
  const health = useMemo(() => buildHealth(rows, today, win), [rows, today, win]);

  const hrv = summarize(rows, "hrv_ms", today);
  const rhr = summarize(rows, "resting_hr", today);
  const sleep = summarize(rows, "sleep_hours", today);
  const bb = summarize(rows, "body_battery", today);
  const motivation = summarize(rows, "motivation", today);
  const soreness = summarize(rows, "soreness", today);
  const sleepQuality = summarize(rows, "sleep_quality", today);
  const stress = summarize(rows, "stress", today);
  const noData = !wellness.loading && [hrv, rhr, sleep, bb, motivation, soreness, sleepQuality, stress].every((s) => s.latest == null);
  const withNotes = rows.filter((r) => r.notes).sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 4);
  const entries30 = rows.filter((r) => r.day >= health[Math.max(0, health.length - 30)]?.day).length;

  const sub = (s: ReturnType<typeof summarize>) =>
    s.latest ? (s.latest.day === today ? "Today" : `Last reading ${shortDate(s.latest.day)}`) : "No reading";

  const scores = [
    { m: MOTIVATION, s: motivation },
    { m: SORENESS, s: soreness },
    { m: SLEEP_QUALITY, s: sleepQuality },
    { m: STRESS, s: stress },
  ];

  return (
    <>
      <Head
        first={hrv.mean7 != null ? `HRV averaged ${Math.round(hrv.mean7)} ms over 7 days.` : noData ? "No recovery data yet." : "Not enough HRV readings for a 7-day mean."}
        second={rhr.mean7 != null ? `Resting HR ${Math.round(rhr.mean7)} bpm.` : noData ? "Fill in the morning check-in below." : undefined}
        facts={[
          sleep.mean7 != null && `Sleep ${hm(sleep.mean7 * 3600)} on average`,
          bb.latest && `Body Battery ${Math.round(bb.latest.value)}`,
          rows.length > 0 && `${entries30} check-in${entries30 === 1 ? "" : "s"} in 30 days`,
        ]}
        aside={
          <Seg value={win} onChange={setWin} label="Time window" options={[{ v: 14, label: "14 d" }, { v: 30, label: "30 d" }, { v: 90, label: "90 d" }]} />
        }
      />
      {wellness.error && <p className="error">{wellness.error}</p>}

      <div className="grid">
        {noData ? (
          <Card title="Recovery" cols={4} source={MANUAL}>
            <p className="muted">No recovery data yet. Log HRV, resting HR, sleep, Body Battery and how you feel in the check-in above and the trends appear here.</p>
          </Card>
        ) : (
          <>
            <Card title={HRV.title} cols={2} tag={hrv.mean30 != null ? `30-day baseline ${Math.round(hrv.mean30)} ms` : "No baseline yet"} source={MANUAL}>
              <Big value={hrv.latest?.value ?? 0} unit={hrv.latest ? "ms" : undefined} format={hrv.latest ? undefined : () => "—"} />
              <p className="muted num">{sub(hrv)}{hrv.mean7 != null && ` · 7-day ${fmtMetric(HRV, hrv.mean7)}`}</p>
              {health.some((d) => d.hrv_ms != null) ? <Trend data={health} m={HRV} baseline={hrv.mean30} reduced={reduced} /> : <p className="muted">No HRV readings in this window.</p>}
            </Card>

            <Card title={RHR.title} cols={2} tag={rhr.mean30 != null ? `30-day baseline ${Math.round(rhr.mean30)} bpm` : "No baseline yet"} source={MANUAL}>
              <Big value={rhr.latest?.value ?? 0} unit={rhr.latest ? "bpm" : undefined} format={rhr.latest ? undefined : () => "—"} />
              <p className="muted num">{sub(rhr)}{rhr.mean7 != null && ` · 7-day ${fmtMetric(RHR, rhr.mean7)}`}</p>
              {health.some((d) => d.resting_hr != null) ? <Trend data={health} m={RHR} baseline={rhr.mean30} reduced={reduced} /> : <p className="muted">No resting HR readings in this window.</p>}
            </Card>

            <Card title={SLEEP.title} cols={2} tag={sleep.mean7 != null ? `7-night ${hm(sleep.mean7 * 3600)}` : "Hours slept"} source={MANUAL}>
              <Big value={(sleep.latest?.value ?? 0) * 3600} format={sleep.latest ? hm : () => "—"} />
              <p className="muted num">{sub(sleep)} · sleep stages are not stored, only hours.</p>
              {health.some((d) => d.sleep_hours != null) ? <Trend data={health} m={SLEEP} baseline={sleep.mean30} reduced={reduced} /> : <p className="muted">No sleep readings in this window.</p>}
            </Card>

            <Card title="Body Battery" tag={bb.latest ? sub(bb) : "No reading"} source={MANUAL}>
              {bb.latest ? (
                <div className="center">
                  <Ring value={bb.latest.value} max={100} tip={`${shortDate(bb.latest.day)} · ${Math.round(bb.latest.value)} / 100`}>
                    <Big value={bb.latest.value} />
                  </Ring>
                  {bb.mean7 != null && <p className="muted num">7-day {Math.round(bb.mean7)}</p>}
                </div>
              ) : (
                <p className="muted">No Body Battery readings.</p>
              )}
            </Card>

            <Card title="Notes" tag={withNotes.length ? "Latest" : undefined} source={MANUAL}>
              {withNotes.length === 0 && <p className="muted">No notes logged.</p>}
              <ul className="notes">
                {withNotes.map((w) => (
                  <li key={w.day}>
                    <b className="num">{dayLabel(w.day)}</b>
                    <span>{w.notes}</span>
                  </li>
                ))}
              </ul>
            </Card>

            {scores.map(({ m, s }) => (
              <Card
                key={m.key}
                title={m.title}
                cols={2}
                tag={s.mean7 != null ? `7-day mean ${s.mean7.toFixed(1)} / 5` : "No 7-day mean yet"}
                source={MANUAL}
              >
                <Big value={s.latest?.value ?? 0} unit={s.latest ? "/ 5" : undefined} format={s.latest ? undefined : () => "—"} />
                <p className="muted num">{sub(s)} · {m.note}</p>
                {health.some((d) => d[m.key] != null) ? (
                  <Trend data={health} m={m} baseline={s.mean30} reduced={reduced} />
                ) : (
                  <p className="muted">No readings in this window.</p>
                )}
              </Card>
            ))}
          </>
        )}

        <BodyCards onUnauthorized={onUnauthorized} win={win} />

        <Morning data={wellness.data} onSaved={wellness.reload} />
      </div>
    </>
  );
}