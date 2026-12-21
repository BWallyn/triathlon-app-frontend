import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Activity, Race, Sport, WeekRow, Wellness } from "../api";
import Big from "../components/Big";
import Card from "../components/Card";
import { CURSOR_BAR, GRID, SPORT_FILL, TICK } from "../components/chart";
import ChartTip from "../components/ChartTip";
import Checklist from "../components/Checklist";
import Head from "../components/Head";
import { SLEEP, Trend } from "../components/HealthTrend";
import { SPORT_LABEL, dayLabel, daysUntil, hm, km, mondayOf, shortDate, todayIso } from "../format";
import { addDays, buildHealth, summarize, type Metric } from "../health";
import { useResource } from "../hooks";
import { useReducedMotion } from "../motion";
import { DERIVED, GARMIN, MANUAL } from "../theme";
import { PlannedCard } from "./PlanWeek";
import ReadinessCard from "../components/ReadinessCard";

const SPORTS: Sport[] = ["swim", "bike", "run", "other"];

const FEEL: { key: Metric; label: string }[] = [
  { key: "motivation", label: "Motivation" },
  { key: "soreness", label: "Muscle soreness" },
  { key: "sleep_quality", label: "Sleep quality" },
  { key: "fatigue", label: "Fatigue" },
  { key: "stress", label: "Stress" },
];

interface DayRow {
  day: string;
  swim: number;
  bike: number;
  run: number;
  other: number;
}

const weekday = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
const inDays = (n: number) => (n === 0 ? "today" : n === 1 ? "in 1 day" : `in ${n} days`);

export default function Today({ onUnauthorized }: { onUnauthorized: () => void }) {
  const reduced = useReducedMotion();
  const weekly = useResource<WeekRow[]>("/metrics/weekly?weeks=2", onUnauthorized);
  const acts = useResource<Activity[]>("/activities?limit=200", onUnauthorized);
  const races = useResource<Race[]>("/plan/races", onUnauthorized);
  const wellness = useResource<Wellness[]>("/wellness?days=30", onUnauthorized);

  const today = todayIso();
  const weeks = weekly.data ?? [];
  const current = weeks[weeks.length - 1];
  const previous = weeks.length > 1 ? weeks[weeks.length - 2] : undefined;
  const total = current?.total_seconds ?? 0;
  const delta = current && previous ? total - previous.total_seconds : null;
  const monday = current?.week_start ?? mondayOf(today);

  const list = acts.data ?? [];
  const last = list[0];
  const next = (races.data ?? []).find((r) => r.is_main && r.race_date >= today); // Main race
  const nDays = next ? daysUntil(next.race_date, today) : null;

  const rows: DayRow[] = Array.from({ length: 7 }, (_, i) => ({ day: addDays(monday, i), swim: 0, bike: 0, run: 0, other: 0 }));
  for (const a of list) {
    const r = rows.find((x) => x.day === a.start_time.slice(0, 10));
    if (r) r[a.sport] += a.duration_s / 3600;
  }
  const sessionsThisWeek = list.filter((a) => a.start_time.slice(0, 10) >= monday).length;

  // Split by sport, last 7 days
  const since7 = addDays(today, -6);
  const week7 = list.filter((a) => a.start_time.slice(0, 10) >= since7);
  const split = SPORTS.map((s) => ({
    sport: s,
    name: SPORT_LABEL[s],
    value: week7.filter((a) => a.sport === s).reduce((t, a) => t + a.duration_s, 0),
  })).filter((d) => d.value > 0);

  // Wellness
  const wRows = wellness.data ?? [];
  const health14 = buildHealth(wRows, today, 14);
  const sleep = summarize(wRows, "sleep_hours", today);
  const sleepSub = sleep.latest ? (sleep.latest.day === today ? "Today" : `Last reading ${shortDate(sleep.latest.day)}`) : "No reading";
  const feel = FEEL.map((f) => ({ ...f, s: summarize(wRows, f.key, today) }));
  const hasFeel = feel.some((f) => f.s.latest != null);

  const errors = [weekly.error, acts.error, races.error, wellness.error].filter((e): e is string => !!e);

  return (
    <>
      <Head
        first={total > 0 ? `${hm(total)} trained this week.` : "No training logged this week yet."}
        second={next ? `${next.name} is ${inDays(nDays ?? 0)}.` : "No race scheduled."}
        facts={[
          sessionsThisWeek > 0 && `${sessionsThisWeek} session${sessionsThisWeek > 1 ? "s" : ""} this week`,
          last && `Last session ${dayLabel(last.start_time)}`,
          next && `Next race ${shortDate(next.race_date)}`,
        ]}
      />
      {errors.map((e) => (
        <p key={e} className="error">{e}</p>
      ))}

      <div className="grid">

        # Readiness card
        <ReadinessCard onUnauthorized={onUnauthorized} />

        # Duration of training this week card, per day, vs last week
        <Card
          title="This week"
          cols={2}
          tag={delta != null ? `${delta >= 0 ? "+" : "−"}${hm(Math.abs(delta))} vs last week` : undefined}
          source={GARMIN}
        >
          <Big value={total} format={hm} />
          <ResponsiveContainer width="100%" height={150}>
            <BarChart data={rows} margin={{ left: -24, right: 4, top: 6 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="day" tickFormatter={weekday} tick={TICK} tickLine={false} axisLine={false} />
              <YAxis tick={TICK} tickLine={false} axisLine={false} unit=" h" allowDecimals={false} />
              <Tooltip
                cursor={CURSOR_BAR}
                content={<ChartTip fmt={(k, v) => [SPORT_LABEL[k as Sport], hm(v * 3600)]} />}
              />
              {SPORTS.map((s) => (
                <Bar key={s} dataKey={s} stackId="w" fill={SPORT_FILL[s]} isAnimationActive={!reduced} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </Card>

        # Split by sport card, last 7 days
        <Card title="Split by sport" tag="Last 7 days" source={GARMIN}>
          {split.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={150}>
                <PieChart>
                  <Pie data={split} dataKey="value" nameKey="name" innerRadius={44} outerRadius={68} paddingAngle={2} stroke="none" isAnimationActive={!reduced}>
                    {split.map((d) => (
                      <Cell key={d.sport} fill={SPORT_FILL[d.sport]} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTip title={`${shortDate(since7)} – ${shortDate(today)}`} fmt={(_k, v, name) => [name, hm(v)]} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="legend num">
                {split.map((d) => (
                  <span key={d.sport}>
                    <i className="dot" style={{ background: SPORT_FILL[d.sport] }} />
                    {d.name} <b>{hm(d.value)}</b>
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p className="muted">No sessions in the last 7 days.</p>
          )}
        </Card>

        # Amount of sleep card, last 7 days, vs 30-day baseline
        <Card
          title="Sleep"
          cols={2}
          tag={sleep.mean7 != null ? `7 nights ${hm(sleep.mean7 * 3600)}` : "Hours slept"}
          source={MANUAL}
        >
          <Big value={(sleep.latest?.value ?? 0) * 3600} format={sleep.latest ? hm : () => "—"} />
          <p className="muted num">{sleepSub} · sleep stages are not stored, only hours.</p>
          {health14.some((d) => d.sleep_hours != null) ? (
            <Trend data={health14} m={SLEEP} baseline={sleep.mean30} reduced={reduced} height={140} />
          ) : (
            <p className="muted">No sleep readings in the last 14 days. Fill in the morning check-in in Health.</p>
          )}
        </Card>

        <Card title="How you feel" tag="Latest · 7-day mean" source={MANUAL}>
          {hasFeel ? (
            <>
              <ul className="kv">
                {feel.map(({ key, label, s }) => (
                  <li key={key}>
                    <span>{label}</span>
                    <span className="num">
                      {s.latest ? `${s.latest.value} / 5` : "—"}
                      {s.mean7 != null && ` · ${s.mean7.toFixed(1)}`}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="muted" style={{ marginTop: "0.6rem" }}>
                5 = good for motivation and sleep quality; 5 = bad for soreness, fatigue and stress.
              </p>
            </>
          ) : (
            <p className="muted">No scores yet. Fill in the morning check-in in Health.</p>
          )}
        </Card>

        # Race countdown card
        <Card
          title="Race countdown"
          tag={next ? (next.distance ?? "Next race") : undefined}
          source="Race plan"
        >
          {next ? (
            <>
              <Big value={nDays ?? 0} unit={nDays === 1 ? "day" : "days"} />
              <p className="line"><b>{next.name}</b></p>
              <p className="muted">{shortDate(next.race_date)}</p>
            </>
          ) : (
            <>
              <div className="big num">—</div>
              <p className="muted">No upcoming race. Add one in Race plan.</p>
            </>
          )}
        </Card>

        # Last workout card
        <Card
          title="Last workout"
          cols={2}
          tag={last ? SPORT_LABEL[last.sport] : undefined}
          source={last && last.load != null ? `${GARMIN} · ${DERIVED}` : GARMIN}
        >
          {last ? (
            <>
              <Big value={last.duration_s} format={hm} />
              <p className="line">
                {SPORT_LABEL[last.sport]}
                {last.indoor ? " · indoor" : ""} · {dayLabel(last.start_time)}
              </p>
              <p className="muted num">
                {[
                  km(last.distance_m),
                  last.avg_hr ? `HR ${Math.round(last.avg_hr)}` : null,
                  last.avg_power ? `${Math.round(last.avg_power)} W` : null,
                  last.load != null ? `estimated load ${last.load}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "No details"}
              </p>
            </>
          ) : (
            <>
              <div className="big num">—</div>
              <p className="muted">No session imported yet. Import .FIT files in Workouts.</p>
            </>
          )}
        </Card>

        # Planned workouts card
        <PlannedCard onUnauthorized={onUnauthorized} />

        # Checklist card
        <Checklist day={today} />
      </div>
    </>
  );
}