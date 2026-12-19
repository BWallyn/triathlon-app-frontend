import { useMemo, useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Wellness } from "../api";
import Big from "../components/Big";
import Card from "../components/Card";
import { ACCENT, CURSOR_LINE, GRID, TICK, WHITE } from "../components/chart";
import ChartTip from "../components/ChartTip";
import Head from "../components/Head";
import Ring from "../components/Ring";
import Seg from "../components/Seg";
import { dayLabel, hm, shortDate, todayIso } from "../format";
import { buildHealth, summarize, type HealthPoint, type Metric } from "../health";
import { useResource } from "../hooks";
import { useReducedMotion } from "../motion";
import { MANUAL } from "../theme";

type Domain = [number | string, number | string];

interface MetricConfig {
  key: Metric;
  title: string;
  unit: string;
  digits: number;
  bars?: boolean;
  domain: Domain;
}

const HRV: MetricConfig = { key: "hrv_ms", title: "HRV", unit: "ms", digits: 0, domain: ["dataMin - 5", "dataMax + 5"] };
const RHR: MetricConfig = { key: "resting_hr", title: "Resting heart rate", unit: "bpm", digits: 0, domain: ["dataMin - 3", "dataMax + 3"] };
const SLEEP: MetricConfig = { key: "sleep_hours", title: "Sleep", unit: "h", digits: 1, bars: true, domain: [0, "dataMax + 1"] };

const fmt = (m: MetricConfig, v: number) => (m.key === "sleep_hours" ? hm(v * 3600) : `${v.toFixed(m.digits)}${m.unit ? ` ${m.unit}` : ""}`);

function Trend({ data, m, baseline, reduced }: { data: HealthPoint[]; m: MetricConfig; baseline: number | null; reduced: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={190}>
      <ComposedChart data={data} margin={{ left: -18, right: 6, top: 6 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="day" tickFormatter={shortDate} tick={TICK} interval="preserveStartEnd" minTickGap={28} tickLine={false} />
        <YAxis domain={m.domain} allowDecimals={false} tick={TICK} tickLine={false} axisLine={false} />
        <Tooltip
          cursor={CURSOR_LINE}
          content={<ChartTip fmt={(k, v) => [k === m.key ? "Daily" : "7-day mean", fmt(m, v)]} />}
        />
        {baseline != null && <ReferenceLine y={baseline} stroke="rgba(255,255,255,0.5)" strokeDasharray="4 4" />}
        {m.bars ? (
          <Bar dataKey={m.key} fill="rgba(255,255,255,0.5)" radius={[5, 5, 0, 0]} maxBarSize={16} isAnimationActive={!reduced} />
        ) : (
          <Line
            dataKey={m.key}
            stroke="none"
            dot={{ r: 3, fill: WHITE, stroke: "none" }}
            activeDot={{ r: 5, fill: WHITE, stroke: "none" }}
            isAnimationActive={!reduced}
          />
        )}
        <Line
          dataKey={`${m.key}_7`}
          stroke={ACCENT}
          strokeWidth={2.5}
          dot={false}
          activeDot={{ r: 5, fill: ACCENT, stroke: "none" }}
          connectNulls
          isAnimationActive={!reduced}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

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
  const noData = !wellness.loading && [hrv, rhr, sleep, bb].every((s) => s.latest == null);
  const withNotes = rows.filter((r) => r.notes).sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 4);
  const entries30 = rows.filter((r) => r.day >= health[Math.max(0, health.length - 30)]?.day).length;

  const sub = (s: ReturnType<typeof summarize>) =>
    s.latest ? (s.latest.day === today ? "Today" : `Last reading ${shortDate(s.latest.day)}`) : "No reading";

  return (
    <>
      <Head
        first={hrv.mean7 != null ? `HRV averaged ${Math.round(hrv.mean7)} ms over 7 days.` : noData ? "No recovery data yet." : "Not enough HRV readings for a 7-day mean."}
        second={rhr.mean7 != null ? `Resting HR ${Math.round(rhr.mean7)} bpm.` : noData ? "Log a morning check-in in Today." : undefined}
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

      {noData ? (
        <div className="grid">
          <Card title="Recovery" cols={4} source={MANUAL}>
            <p className="muted">No recovery data yet. Log HRV, resting HR, sleep and Body Battery in the morning check-in (Today) and the trends appear here.</p>
          </Card>
        </div>
      ) : (
        <div className="grid">
          <Card title={HRV.title} cols={2} tag={hrv.mean30 != null ? `30-day baseline ${Math.round(hrv.mean30)} ms` : "No baseline yet"} source={MANUAL}>
            <Big value={hrv.latest?.value ?? 0} unit={hrv.latest ? "ms" : undefined} format={hrv.latest ? undefined : () => "—"} />
            <p className="muted num">{sub(hrv)}{hrv.mean7 != null && ` · 7-day ${fmt(HRV, hrv.mean7)}`}</p>
            {health.some((d) => d.hrv_ms != null) ? <Trend data={health} m={HRV} baseline={hrv.mean30} reduced={reduced} /> : <p className="muted">No HRV readings in this window.</p>}
          </Card>

          <Card title={RHR.title} cols={2} tag={rhr.mean30 != null ? `30-day baseline ${Math.round(rhr.mean30)} bpm` : "No baseline yet"} source={MANUAL}>
            <Big value={rhr.latest?.value ?? 0} unit={rhr.latest ? "bpm" : undefined} format={rhr.latest ? undefined : () => "—"} />
            <p className="muted num">{sub(rhr)}{rhr.mean7 != null && ` · 7-day ${fmt(RHR, rhr.mean7)}`}</p>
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
        </div>
      )}
    </>
  );
}
