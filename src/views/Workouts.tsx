import { Bar, BarChart, Cell, CartesianGrid, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Activity, Pmc, Sport, WeekRow } from "../api";
import Big from "../components/Big";
import Card from "../components/Card";
import { ACCENT, CURSOR_BAR, CURSOR_LINE, GRID, SPORT_FILL, TICK, WHITE } from "../components/chart";
import ChartTip from "../components/ChartTip";
import Head from "../components/Head";
import LoadStat from "../components/LoadStat";
import { SPORT_LABEL, hm, shortDate, todayIso } from "../format";
import { addDays } from "../health";
import { useResource } from "../hooks";
import { useReducedMotion } from "../motion";
import { DERIVED, GARMIN } from "../theme";
import { PlanCard } from "./PlanWeek";
import { SessionList } from "./Sessions";
import WorkoutMatchPanel from "../components/WorkoutMatchPanel";
import WorkoutAuditPanel from "../components/WorkoutAuditPanel";

const SPORTS: Sport[] = ["swim", "bike", "run", "other"];

export default function Workouts({ onUnauthorized, goSettings }: { onUnauthorized: () => void; goSettings: () => void }) {
  const reduced = useReducedMotion();
  const acts = useResource<Activity[]>("/activities?limit=60", onUnauthorized);
  const pmc = useResource<Pmc>("/metrics/pmc?days=120", onUnauthorized);
  const weekly = useResource<WeekRow[]>("/metrics/weekly?weeks=12", onUnauthorized);

  const today = todayIso();
  const since = addDays(today, -13);
  const all = acts.data ?? [];
  const recent = all.filter((a) => a.start_time.slice(0, 10) >= since);
  const recentSeconds = recent.reduce((s, a) => s + a.duration_s, 0);

  const split = SPORTS.map((s) => ({
    sport: s,
    name: SPORT_LABEL[s],
    value: recent.filter((a) => a.sport === s).reduce((t, a) => t + a.duration_s, 0),
  })).filter((d) => d.value > 0);

  const series = pmc.data?.series ?? [];
  const last = series[series.length - 1];
  const daily = series.slice(-14);
  const missing = (pmc.data?.missing.hr.length ?? 0) + (pmc.data?.missing.power.length ?? 0) > 0;

  const bars = (weekly.data ?? []).map((w) => ({
    label: w.week_start,
    swim: +((w.sports.swim?.seconds ?? 0) / 3600).toFixed(2),
    bike: +((w.sports.bike?.seconds ?? 0) / 3600).toFixed(2),
    run: +((w.sports.run?.seconds ?? 0) / 3600).toFixed(2),
    other: +((w.sports.other?.seconds ?? 0) / 3600).toFixed(2),
  }));

  const errors = [acts.error, pmc.error, weekly.error].filter((e): e is string => !!e);

  return (
    <>
      <Head
        first={recent.length > 0 ? `${recent.length} session${recent.length > 1 ? "s" : ""} in the last 14 days.` : "No sessions in the last 14 days."}
        second={recent.length > 0 ? `${hm(recentSeconds)} of training.` : undefined}
        facts={[
          last && `Fitness (CTL) ${last.ctl}`,
          last && `Form (TSB) ${last.tsb}`,
          split.length > 0 && `Most time on ${SPORT_LABEL[[...split].sort((a, b) => b.value - a.value)[0].sport].toLowerCase()}`,
        ]}
      />
      {errors.map((e) => (
        <p key={e} className="error">{e}</p>
      ))}

      <div className="grid">
        {missing && (
          <Card title="Load" cols={4} tag="Settings missing" tone="warn" source="Settings">
            <p className="muted">Load can't be calculated for some sessions because some settings are missing.</p>
            <button className="ghost" onClick={goSettings}>Complete settings</button>
          </Card>
        )}

        {series.length > 0 && last && (
          <Card title="Load and fitness" cols={2} rows={2} tag={last.warmup ? "History < 42 days" : "Estimated"} tone={last.warmup ? "warn" : undefined} source={DERIVED}>
            <div className="stats num">
              <LoadStat metric="ctl" value={last.ctl} />
              <LoadStat metric="atl" value={last.atl} />
              <LoadStat metric="tsb" value={last.tsb} />
            </div>
            {last.warmup && <p className="muted">Less than 42 days of history: CTL is underestimated until you import more sessions.</p>}
            <ResponsiveContainer width="100%" height={290}>
              <LineChart data={series} margin={{ left: -20, right: 4, top: 4 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="day" tickFormatter={shortDate} tick={TICK} interval="preserveStartEnd" minTickGap={40} tickLine={false} />
                <YAxis tick={TICK} tickLine={false} axisLine={false} />
                <Tooltip cursor={CURSOR_LINE} content={<ChartTip fmt={(k, v) => [k.toUpperCase(), v.toFixed(1)]} />} />
                <ReferenceLine y={0} stroke="rgba(255,255,255,0.4)" />
                <Line type="monotone" dataKey="ctl" stroke={ACCENT} strokeWidth={2.5} dot={false} activeDot={{ r: 5, fill: ACCENT, stroke: "none" }} isAnimationActive={!reduced} />
                <Line type="monotone" dataKey="atl" stroke={WHITE} strokeWidth={1.5} strokeDasharray="5 4" dot={false} activeDot={{ r: 4, fill: WHITE, stroke: "none" }} isAnimationActive={!reduced} />
                <Line type="monotone" dataKey="tsb" stroke="rgba(255,255,255,0.6)" strokeWidth={1.5} strokeDasharray="1 4" dot={false} activeDot={{ r: 4, fill: WHITE, stroke: "none" }} isAnimationActive={!reduced} />
              </LineChart>
            </ResponsiveContainer>
            {pmc.data && pmc.data.skipped_activities > 0 && (
              <p className="muted">{pmc.data.skipped_activities} session(s) excluded for lack of settings.</p>
            )}
          </Card>
        )}

        <Card title="Split by sport" tag="Last 14 days" source={GARMIN}>
          {split.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={150}>
                <PieChart>
                  <Pie data={split} dataKey="value" nameKey="name" innerRadius={44} outerRadius={68} paddingAngle={2} stroke="none" isAnimationActive={!reduced}>
                    {split.map((d) => (
                      <Cell key={d.sport} fill={SPORT_FILL[d.sport]} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTip title={`${shortDate(since)} – ${shortDate(today)}`} fmt={(_k, v, name) => [name, hm(v)]} />} />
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
            <p className="muted">No sessions in the last 14 days.</p>
          )}
        </Card>

        <Card title="Sessions" tag="Last 14 days" source={GARMIN}>
          <Big value={recent.length} />
          <p className="muted num">{hm(recentSeconds)} of training</p>
        </Card>

        {daily.length > 0 && (
          <Card title="Daily load" cols={2} tag="Last 14 days" source={DERIVED}>
            <ResponsiveContainer width="100%" height={120}>
              <BarChart data={daily} margin={{ left: -24, right: 4, top: 4 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="day" tickFormatter={shortDate} tick={TICK} interval="preserveStartEnd" minTickGap={30} tickLine={false} />
                <YAxis tick={TICK} tickLine={false} axisLine={false} />
                <Tooltip cursor={CURSOR_BAR} content={<ChartTip fmt={() => ["Estimated load", ""]} />} />
                <Bar dataKey="load" radius={[4, 4, 0, 0]} isAnimationActive={!reduced}>
                  {daily.map((d, i) => (
                    <Cell key={d.day} fill={i === daily.length - 1 ? ACCENT : "rgba(255,255,255,0.7)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
        )}

        <Card title="Volume, last 12 weeks" cols={4} tag="Weekly hours" source={GARMIN}>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={bars} margin={{ left: -20, right: 4, top: 4 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="label" tickFormatter={shortDate} tick={TICK} interval="preserveStartEnd" tickLine={false} />
              <YAxis tick={TICK} tickLine={false} axisLine={false} unit=" h" />
              <Tooltip
                cursor={CURSOR_BAR}
                content={<ChartTip labelFmt={(l) => `Week of ${shortDate(l)}`} fmt={(k, v) => [SPORT_LABEL[k as Sport], hm(v * 3600)]} />}
              />
              {SPORTS.map((s) => (
                <Bar key={s} dataKey={s} stackId="v" fill={SPORT_FILL[s]} isAnimationActive={!reduced} />
              ))}
            </BarChart>
          </ResponsiveContainer>
          <div className="legend num">
            {SPORTS.map((s) => (
              <span key={s}>
                <i className="dot" style={{ background: SPORT_FILL[s] }} />
                {SPORT_LABEL[s]}
              </span>
            ))}
          </div>
        </Card>

        <PlanCard onUnauthorized={onUnauthorized} />

        <WorkoutMatchPanel onUnauthorized={onUnauthorized} onChanged={acts.reload} />

        <WorkoutAuditPanel onUnauthorized={onUnauthorized} />

        <SessionList data={acts.data} error={null} reload={() => void acts.reload()} recent={recent} />
      </div>
    </>
  );
}
