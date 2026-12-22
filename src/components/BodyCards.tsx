import { CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { shortDate, todayIso } from "../format";
import { addDays } from "../health";
import { useResource } from "../hooks";
import { useReducedMotion } from "../motion";
import Big from "./Big";
import Card from "./Card";
import { ACCENT, CURSOR_LINE, GRID, TICK, WHITE } from "./chart";
import ChartTip from "./ChartTip";

type Key = "weight_kg" | "fat_ratio_pct" | "fat_mass_kg" | "muscle_mass_kg" | "hydration_kg" | "bone_mass_kg";
type Measure = { measured_at: string } & Partial<Record<Key, number>>;

const METRICS: { key: Key; title: string; unit: string; digits: number; cols: 2 | 4 }[] = [
  { key: "weight_kg", title: "Weight", unit: "kg", digits: 1, cols: 4 },
  { key: "fat_ratio_pct", title: "Body fat", unit: "%", digits: 1, cols: 2 },
  { key: "muscle_mass_kg", title: "Muscle mass", unit: "kg", digits: 1, cols: 2 },
  { key: "hydration_kg", title: "Body water", unit: "kg", digits: 1, cols: 2 },
  { key: "bone_mass_kg", title: "Bone mass", unit: "kg", digits: 2, cols: 2 },
];

const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;

/** Least-squares slope per week over the last 28 days (>= 5 readings spanning >= 14 days). */
function weeklyTrend(points: { day: string; value: number }[], today: string): number | null {
  const pts = points
    .filter((p) => p.day >= addDays(today, -27))
    .map((p) => ({ x: Date.parse(p.day) / 86_400_000, y: p.value }));
  if (pts.length < 5 || pts[pts.length - 1].x - pts[0].x < 14) return null;
  const mx = mean(pts.map((p) => p.x));
  const my = mean(pts.map((p) => p.y));
  const num = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0);
  const den = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  return (num / den) * 7;
}

/** Withings body measurements: first weigh-in of each day, with its 7-day mean. */
export default function BodyCards({ onUnauthorized, win }: { onUnauthorized: () => void; win: number }) {
  const reduced = useReducedMotion();
  const { data, error, loading } = useResource<{ measures: Measure[] }>("/withings/preview?days=365", onUnauthorized);
  const today = todayIso();

  // Rows arrive oldest first, so the first one seen for a day is the morning weigh-in.
  const byDay = new Map<string, Measure>();
  for (const m of data?.measures ?? []) {
    const day = m.measured_at.slice(0, 10);
    if (!byDay.has(day)) byDay.set(day, m);
  }

  if (error || (!loading && byDay.size === 0)) {
    return (
      <Card title="Body" cols={4} tag="No data" source="Withings">
        {error ? <p className="error">{error}</p> : <p className="muted">No weigh-in in the last 12 months. Step on your scale, then reload.</p>}
      </Card>
    );
  }
  if (loading) {
    return (
      <Card title="Body" cols={4} source="Withings">
        <p className="muted">Loading weigh-ins…</p>
      </Card>
    );
  }

  return (
    <>
      {METRICS.map(({ key, title, unit, digits, cols }) => {
        const points = [...byDay]
          .flatMap(([day, m]) => (m[key] != null ? [{ day, value: m[key] as number }] : []))
          .sort((a, b) => (a.day < b.day ? -1 : 1));
        if (points.length === 0) return null;
        const values = new Map(points.map((p) => [p.day, p.value]));
        const last7 = (day: string) =>
          Array.from({ length: 7 }, (_, i) => values.get(addDays(day, -i))).filter((v): v is number => v != null);
        const series = Array.from({ length: win }, (_, i) => {
          const day = addDays(today, i - win + 1);
          const w = last7(day);
          return { day, value: values.get(day) ?? null, avg: w.length >= 3 ? mean(w) : null };
        });
        const latest = points[points.length - 1];
        const week = last7(today);
        const trend = weeklyTrend(points, today);
        const fatKg = key === "fat_ratio_pct" ? byDay.get(latest.day)?.fat_mass_kg : undefined;

        return (
          <Card
            key={key}
            title={title}
            cols={cols}
            tag={week.length >= 3 ? `7-day ${mean(week).toFixed(digits)} ${unit}` : "No 7-day mean yet"}
            source={key === "weight_kg" ? "Withings · Measured" : "Withings · Estimated by impedance"}
          >
            <Big value={latest.value} digits={digits} unit={unit} />
            <p className="muted num">
              {latest.day === today ? "Today" : `Last weigh-in ${shortDate(latest.day)}`}
              {fatKg != null && ` · ${fatKg.toFixed(1)} kg of fat`}
              {trend != null && ` · 28-day trend ${trend > 0 ? "+" : ""}${trend.toFixed(2)} ${unit}/week`}
            </p>
            {series.some((d) => d.value != null) ? (
              <ResponsiveContainer width="100%" height={cols === 4 ? 240 : 160}>
                <ComposedChart data={series} margin={{ left: -18, right: 6, top: 6 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="day" tickFormatter={shortDate} tick={TICK} interval="preserveStartEnd" minTickGap={28} tickLine={false} />
                  <YAxis domain={["dataMin - 0.5", "dataMax + 0.5"]} tickFormatter={(v: number) => v.toFixed(1)} tick={TICK} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={CURSOR_LINE}
                    content={<ChartTip fmt={(k, v) => [k === "avg" ? "7-day mean" : "Weigh-in", `${v.toFixed(digits)} ${unit}`]} />}
                  />
                  <Line dataKey="value" stroke="none" dot={{ r: 3, fill: WHITE, stroke: "none" }} isAnimationActive={!reduced} />
                  <Line dataKey="avg" stroke={ACCENT} strokeWidth={2.5} dot={false} connectNulls isAnimationActive={!reduced} />
                </ComposedChart>
              </ResponsiveContainer>
            ) : (
              <p className="muted">No weigh-in in this window.</p>
            )}
          </Card>
        );
      })}
    </>
  );
}
