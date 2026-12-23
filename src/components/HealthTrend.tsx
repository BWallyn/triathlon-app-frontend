import { Bar, CartesianGrid, ComposedChart, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { hm, shortDate } from "../format";
import type { HealthPoint, Metric } from "../health";
import { ACCENT, CURSOR_LINE, GRID, TICK, WHITE } from "./chart";
import ChartTip from "./ChartTip";

type Domain = [number | string, number | string];

export interface MetricConfig {
  key: Metric;
  title: string;
  unit: string;
  digits: number;
  bars?: boolean;
  domain: Domain;
  note?: string;
}

export const HRV: MetricConfig = { key: "hrv_ms", title: "HRV", unit: "ms", digits: 0, domain: ["dataMin - 5", "dataMax + 5"] };
export const RHR: MetricConfig = { key: "resting_hr", title: "Resting heart rate", unit: "bpm", digits: 0, domain: ["dataMin - 3", "dataMax + 3"] };
export const SLEEP: MetricConfig = { key: "sleep_hours", title: "Sleep", unit: "h", digits: 1, bars: true, domain: [0, "dataMax + 1"] };
export const MOTIVATION: MetricConfig = { key: "motivation", title: "Motivation", unit: "/ 5", digits: 1, domain: [1, 5], note: "1 = none, 5 = very motivated" };
export const SORENESS: MetricConfig = { key: "soreness", title: "Muscle soreness", unit: "/ 5", digits: 1, domain: [1, 5], note: "1 = none, 5 = very sore" };
export const SLEEP_QUALITY: MetricConfig = { key: "sleep_quality", title: "Perceived sleep quality", unit: "/ 5", digits: 1, domain: [1, 5], note: "1 = poor, 5 = excellent" };
export const STRESS: MetricConfig = { key: "stress", title: "Stress", unit: "/ 5", digits: 1, domain: [1, 5], note: "1 = none, 5 = very stressed" };

export const fmtMetric = (m: MetricConfig, v: number) =>
  m.key === "sleep_hours" ? hm(v * 3600) : `${v.toFixed(m.digits)}${m.unit ? ` ${m.unit}` : ""}`;

/** Daily readings (dots or bars) plus the 7-day mean line and an optional 30-day baseline. */
export function Trend({
  data,
  m,
  baseline,
  reduced,
  height = 190,
}: {
  data: HealthPoint[];
  m: MetricConfig;
  baseline: number | null;
  reduced: boolean;
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ left: -18, right: 6, top: 6 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="day" tickFormatter={shortDate} tick={TICK} interval="preserveStartEnd" minTickGap={28} tickLine={false} />
        <YAxis domain={m.domain} allowDecimals={false} tick={TICK} tickLine={false} axisLine={false} />
        <Tooltip
          cursor={CURSOR_LINE}
          content={<ChartTip fmt={(k, v) => [k === m.key ? "Daily" : "7-day mean", fmtMetric(m, v)]} />}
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

const FEELING: { m: MetricConfig; stroke: string; dash?: string }[] = [
  { m: MOTIVATION, stroke: ACCENT },
  { m: SORENESS, stroke: WHITE, dash: "5 4" },
  { m: SLEEP_QUALITY, stroke: "rgba(255,255,255,0.6)", dash: "1 4" },
];

/** The three 1–5 scores on one chart (daily values, gaps bridged). */
export function FeelingChart({ data, reduced, height = 150 }: { data: HealthPoint[]; reduced: boolean; height?: number }) {
  return (
    <>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ left: -24, right: 6, top: 6 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="day" tickFormatter={shortDate} tick={TICK} interval="preserveStartEnd" minTickGap={28} tickLine={false} />
          <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={TICK} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={CURSOR_LINE}
            content={<ChartTip fmt={(k, v) => [FEELING.find((f) => f.m.key === k)?.m.title ?? k, `${v} / 5`]} />}
          />
          {FEELING.map(({ m, stroke, dash }) => (
            <Line
              key={m.key}
              dataKey={m.key}
              stroke={stroke}
              strokeWidth={m.key === "motivation" ? 2.5 : 1.5}
              strokeDasharray={dash}
              dot={{ r: 2.5, fill: stroke, stroke: "none" }}
              activeDot={{ r: 4, fill: stroke, stroke: "none" }}
              connectNulls
              isAnimationActive={!reduced}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
      <div className="legend num">
        {FEELING.map(({ m, stroke }) => (
          <span key={m.key}>
            <i className="dot" style={{ background: stroke }} />
            {m.title}
          </span>
        ))}
      </div>
    </>
  );
}