import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Activity, Race, Sport, WeekRow, Wellness } from "../api";
import { FeelingChart, HRV, Trend } from "../components/HealthTrend";
import Big from "../components/Big";
import Card from "../components/Card";
import { CURSOR_BAR, GRID, SPORT_FILL, TICK } from "../components/chart";
import ChartTip from "../components/ChartTip";
import Checklist from "../components/Checklist";
import Head from "../components/Head";
import { SPORT_LABEL, dayLabel, daysUntil, hm, km, mondayOf, shortDate, todayIso } from "../format";
import { buildHealth, addDays, summarize } from "../health";
import { useResource } from "../hooks";
import { useReducedMotion } from "../motion";
import { MANUAL, DERIVED, GARMIN } from "../theme";
import { PlannedCard } from "./PlanWeek";
import ReadinessCard from "../components/ReadinessCard";

const SPORTS: Sport[] = ["swim", "bike", "run", "other"];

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
  const next = (races.data ?? []).find((r) => r.is_main && r.race_date >= today);  // Main race
  const nDays = next ? daysUntil(next.race_date, today) : null;
  const others = (races.data ?? [])
    .filter((r) => r.race_date >= today && r.id !== next?.id)
    .sort((a, b) => (a.race_date < b.race_date ? -1 : 1));

  const rows: DayRow[] = Array.from({ length: 7 }, (_, i) => ({ day: addDays(monday, i), swim: 0, bike: 0, run: 0, other: 0 }));
  for (const a of list) {
    const r = rows.find((x) => x.day === a.start_time.slice(0, 10));
    if (r) r[a.sport] += a.duration_s / 3600;
  }
  const sessionsThisWeek = list.filter((a) => a.start_time.slice(0, 10) >= monday).length;
  const wRows = wellness.data ?? [];
  const health14 = buildHealth(wRows, today, 14);
  const hrv = summarize(wRows, "hrv_ms", today);
  const hasHrv = health14.some((d) => d.hrv_ms != null);
  const hasFeeling = health14.some((d) => d.motivation != null || d.soreness != null || d.sleep_quality != null);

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
        <ReadinessCard onUnauthorized={onUnauthorized} />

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

        <Card
          title="HRV"
          cols={2}
          tag={hrv.mean7 != null ? `7-day mean ${Math.round(hrv.mean7)} ms` : "Last 14 days"}
          source={MANUAL}
        >
          {hrv.latest ? (
            <>
              <Big value={hrv.latest.value} unit="ms" />
              {hasHrv && <Trend data={health14} m={HRV} baseline={hrv.mean30} reduced={reduced} height={140} />}
            </>
          ) : (
            <>
              <div className="big num">—</div>
              <p className="muted">No HRV logged yet. Fill in the morning check-in in Health.</p>
            </>
          )}
        </Card>

        <Card title="How you feel" cols={2} tag="Last 14 days" source={MANUAL}>
          {hasFeeling ? (
            <FeelingChart data={health14} reduced={reduced} height={170} />
          ) : (
            <p className="muted">No motivation, soreness or sleep-quality scores yet. Fill in the morning check-in in Health.</p>
          )}
        </Card>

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

        <PlannedCard onUnauthorized={onUnauthorized} />

        <Card title="Race countdown" cols={2} tag={next ? (next.distance ?? "Main race") : undefined} source="Race plan">
            {next ? (
                <>
                <Big value={nDays ?? 0} unit={nDays === 1 ? "day" : "days"} />
                <p className="line"><b>{next.name}</b></p>
                <p className="muted num">
                    {shortDate(next.race_date)} · {Math.floor((nDays ?? 0) / 7)} weeks and {(nDays ?? 0) % 7} days
                </p>
                {others.length > 0 && (
                    <ul className="kv">
                    {others.map((r) => (
                        <li key={r.id}>
                        <span>{r.name} · {shortDate(r.race_date)}</span>
                        <span className="num">{inDays(daysUntil(r.race_date, today))}</span>
                        </li>
                    ))}
                    </ul>
                )}
                </>
            ) : (
                <>
                <div className="big num">—</div>
                <p className="muted">No upcoming race. Add one in Race plan.</p>
                </>
            )}
        </Card>

        <Checklist day={today} />
      </div>
    </>
  );
}
