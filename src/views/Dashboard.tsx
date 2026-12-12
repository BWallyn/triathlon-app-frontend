import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Pmc, Sport, WeekRow, Wellness } from "../api";
import { SPORT_LABEL, hm, shortDate, todayIso } from "../format";
import { addDays, buildHealth, summarize, type HealthPoint, type Metric } from "../health";
import { useResource } from "../hooks";

const SPORTS: Sport[] = ["swim", "bike", "run"];
const COLOR: Record<string, string> = { swim: "var(--swim)", bike: "var(--bike)", run: "var(--run)" };

const TICK = { fontSize: 11, fill: "var(--muted)" };
const TIP = {
  background: "var(--surface-solid)",
  border: "1px solid var(--line)",
  borderRadius: 12,
  fontSize: 12,
  boxShadow: "none",
};

type Domain = [number | string, number | string];

interface MetricConfig {
  key: Metric;
  title: string;
  unit: string;
  digits: number;
  bars?: boolean;
  domain: Domain;
  note: string;
}

const METRICS: MetricConfig[] = [
  { key: "hrv_ms", title: "HRV", unit: "ms", digits: 0, domain: ["dataMin - 5", "dataMax + 5"], note: "Dots are daily readings. The line is the 7-day mean." },
  { key: "resting_hr", title: "Resting heart rate", unit: "bpm", digits: 0, domain: ["dataMin - 3", "dataMax + 3"], note: "Dots are daily readings. The line is the 7-day mean." },
  { key: "sleep_hours", title: "Sleep", unit: "h", digits: 1, bars: true, domain: [0, "dataMax + 1"], note: "Bars are hours slept. The line is the 7-day mean." },
  { key: "body_battery", title: "Body Battery", unit: "", digits: 0, domain: [0, 100], note: "Dots are daily readings. The line is the 7-day mean." },
];

const fmt = (m: MetricConfig, v: number) => (m.key === "sleep_hours" ? hm(v * 3600) : v.toFixed(m.digits));

function Seg<T extends number>({ value, options, onChange, label }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.v} aria-pressed={value === o.v} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Spark({ data, m }: { data: HealthPoint[]; m: MetricConfig }) {
  const hasData = data.some((d) => d[m.key] != null);
  if (!hasData) return <div className="spark spark-empty" />;
  return (
    <div className="spark" aria-hidden="true">
      <ResponsiveContainer width="100%" height={40}>
        {m.bars ? (
          <BarChart data={data} margin={{ top: 2, bottom: 0, left: 0, right: 0 }}>
            <YAxis hide domain={[0, "dataMax + 1"]} />
            <Bar dataKey={m.key} fill="var(--accent)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
          </BarChart>
        ) : (
          <LineChart data={data} margin={{ top: 4, bottom: 4, left: 2, right: 2 }}>
            <YAxis hide domain={m.domain} />
            <Line dataKey={`${m.key}_7`} stroke="var(--accent)" strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

function TrendChart({ data, m, baseline }: { data: HealthPoint[]; m: MetricConfig; baseline: number | null }) {
  return (
    <ResponsiveContainer width="100%" height={190}>
      <ComposedChart data={data} margin={{ left: -18, right: 6, top: 6 }}>
        <CartesianGrid stroke="var(--line)" vertical={false} />
        <XAxis dataKey="day" tickFormatter={shortDate} tick={TICK} interval="preserveStartEnd" minTickGap={28} tickLine={false} />
        <YAxis domain={m.domain} allowDecimals={false} tick={TICK} tickLine={false} axisLine={false} />
        <Tooltip
          contentStyle={TIP}
          labelFormatter={(d: string) => shortDate(d)}
          formatter={(v: number, n: string) => [`${m.key === "sleep_hours" ? fmt(m, v) : v.toFixed(m.digits)} ${m.unit}`.trim(), n === m.key ? "Daily" : "7-day mean"]}
        />
        {baseline != null && <ReferenceLine y={baseline} stroke="var(--muted)" strokeDasharray="4 4" />}
        {m.bars ? (
          <Bar dataKey={m.key} fill="var(--accent)" fillOpacity={0.35} radius={[5, 5, 0, 0]} maxBarSize={16} isAnimationActive={false} />
        ) : (
          <Line dataKey={m.key} stroke="none" dot={{ r: 3, fill: "var(--accent)", stroke: "none" }} activeDot={{ r: 5 }} isAnimationActive={false} />
        )}
        <Line dataKey={`${m.key}_7`} stroke={m.bars ? "var(--accent)" : "var(--ink)"} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export default function Dashboard({ onUnauthorized, goSettings }: { onUnauthorized: () => void; goSettings: () => void }) {
  const weekly = useResource<WeekRow[]>("/metrics/weekly?weeks=12", onUnauthorized);
  const pmc = useResource<Pmc>("/metrics/pmc?days=120", onUnauthorized);
  const wellness = useResource<Wellness[]>("/wellness?days=90", onUnauthorized);
  const [win, setWin] = useState<14 | 30 | 90>(30);

  const today = todayIso();
  const rows = wellness.data ?? [];
  const health = useMemo(() => buildHealth(rows, today, win), [rows, today, win]);

  const weeks = weekly.data ?? [];
  const current = weeks[weeks.length - 1];
  const previous = weeks.length > 1 ? weeks[weeks.length - 2] : undefined;
  const total = current?.total_seconds ?? 0;
  const delta = current && previous ? current.total_seconds - previous.total_seconds : null;
  const range = current ? `${shortDate(current.week_start)} – ${shortDate(addDays(current.week_start, 6))}` : "";

  const missingHr = pmc.data?.missing.hr ?? [];
  const missingPower = pmc.data?.missing.power ?? [];
  const series = pmc.data?.series ?? [];
  const last = series[series.length - 1];
  const daily = series.slice(-14);
  const dailyMax = Math.max(1, ...daily.map((d) => d.load));

  const bars = weeks.map((w) => ({
    label: shortDate(w.week_start),
    swim: +((w.sports.swim?.seconds ?? 0) / 3600).toFixed(2),
    bike: +((w.sports.bike?.seconds ?? 0) / 3600).toFixed(2),
    run: +((w.sports.run?.seconds ?? 0) / 3600).toFixed(2),
  }));

  const summaries = METRICS.map((m) => ({ m, s: summarize(rows, m.key, today) }));
  const noHealth = !wellness.loading && summaries.every(({ s }) => s.latest == null);

  return (
    <>
      {weekly.error && <p className="error">{weekly.error}</p>}

      <section className="hero" aria-labelledby="hero-title">
        <p className="eyebrow">Week of {range || "…"}</p>
        <h1 id="hero-title">This week</h1>
        <div className="hero-body">
          <div>
            <div className="hero-total num">
              {hm(total)}
              <small>of training</small>
            </div>
            {delta != null && (
              <p className="hero-delta num">
                {delta >= 0 ? "+" : "−"}
                {hm(Math.abs(delta))} vs previous week
              </p>
            )}
            <div className="splitbar" role="img" aria-label="Time split by sport">
              {SPORTS.map((s) => (
                <span key={s} className={`c-${s}`} style={{ flexGrow: current?.sports[s]?.seconds ?? 0, flexBasis: 0 }} />
              ))}
            </div>
            <div className="legend num">
              {SPORTS.map((s) => (
                <span key={s}>
                  <i className={`dot c-${s}`} />
                  {SPORT_LABEL[s]} <b>{hm(current?.sports[s]?.seconds ?? 0)}</b>
                </span>
              ))}
            </div>
          </div>
          {daily.length > 0 && (
            <div>
              <p className="eyebrow">Daily load · last 14 days</p>
              <div className="profile" role="img" aria-label="Estimated training load per day, last 14 days">
                {daily.map((d, i) => (
                  <span
                    key={d.day}
                    className={i === daily.length - 1 ? "last" : ""}
                    style={{ height: `${Math.max(5, (d.load / dailyMax) * 100)}%` }}
                    title={`${shortDate(d.day)} · load ${d.load}`}
                  />
                ))}
              </div>
              <div className="profile-axis num">
                <span>{shortDate(daily[0].day)}</span>
                <span>{shortDate(daily[daily.length - 1].day)}</span>
              </div>
            </div>
          )}
        </div>
      </section>

      {(missingHr.length > 0 || missingPower.length > 0) && (
        <div className="notice">
          Load can't be calculated for some sessions: missing settings.
          <br />
          <button className="ghost" onClick={goSettings}>Complete settings</button>
        </div>
      )}

      <section className="section">
        <div className="section-head">
          <h2>Your recovery</h2>
          <Seg value={win} onChange={setWin} label="Time window" options={[{ v: 14, label: "14 d" }, { v: 30, label: "30 d" }, { v: 90, label: "90 d" }]} />
        </div>
        {wellness.error && <p className="error">{wellness.error}</p>}
        {noHealth ? (
          <div className="panel">
            <p className="muted" style={{ margin: 0 }}>No recovery data yet. Log HRV, resting HR, sleep and Body Battery in the Morning tab and the trends appear here.</p>
          </div>
        ) : (
          <>
            <div className="tiles">
              {summaries.map(({ m, s }) => (
                <div key={m.key} className="tile">
                  <p className="eyebrow">{m.title}</p>
                  <div className="tile-val num">
                    {s.latest ? fmt(m, s.latest.value) : "—"}
                    {s.latest && m.unit && m.key !== "sleep_hours" && <small>{m.unit}</small>}
                  </div>
                  <p className="tile-sub num">
                    {s.latest && s.latest.day !== today ? `Last reading ${shortDate(s.latest.day)}` : s.latest ? "Today" : "No reading"}
                    {s.mean7 != null && ` · 7-day ${fmt(m, s.mean7)}`}
                  </p>
                  <Spark data={health} m={m} />
                </div>
              ))}
            </div>

            <div className="grid-2 section">
              {summaries.map(({ m, s }) => (
                <div key={m.key} className="panel">
                  <h3>{m.title}</h3>
                  <p className="chart-note">
                    {m.note}
                    {s.mean30 != null && ` Dashed line: 30-day mean (${fmt(m, s.mean30)}${m.unit && m.key !== "sleep_hours" ? ` ${m.unit}` : ""}).`}
                  </p>
                  {health.some((d) => d[m.key] != null) ? (
                    <TrendChart data={health} m={m} baseline={s.mean30} />
                  ) : (
                    <p className="muted">No {m.title.toLowerCase()} readings in this window.</p>
                  )}
                </div>
              ))}
            </div>
            <p className="chart-note">The 7-day mean needs at least 3 readings in those 7 days and the 30-day mean at least 5. Missing days stay blank.</p>
          </>
        )}
      </section>

      <section className="section">
        <h2>Training load</h2>
        <div className="panel">
          {series.length > 0 && last ? (
            <>
              <div className="stats num">
                <div>
                  <p className="eyebrow">Fitness · CTL</p>
                  <b>{last.ctl}</b>
                </div>
                <div>
                  <p className="eyebrow">Fatigue · ATL</p>
                  <b>{last.atl}</b>
                </div>
                <div>
                  <p className="eyebrow">Form · TSB</p>
                  <b>{last.tsb}</b>
                </div>
              </div>
              {last.warmup && (
                <p className="muted">Less than 42 days of history: CTL is underestimated until you import more sessions.</p>
              )}
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={series} margin={{ left: -20, right: 4, top: 4 }}>
                  <CartesianGrid stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="day" tickFormatter={shortDate} tick={TICK} interval="preserveStartEnd" minTickGap={40} tickLine={false} />
                  <YAxis tick={TICK} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={TIP} labelFormatter={(d: string) => shortDate(d)} />
                  <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
                  <ReferenceLine y={0} stroke="var(--muted)" />
                  <Line type="monotone" dataKey="ctl" name="CTL" stroke="var(--accent)" dot={false} strokeWidth={2.5} isAnimationActive={false} />
                  <Line type="monotone" dataKey="atl" name="ATL" stroke="var(--run)" dot={false} strokeWidth={1.5} strokeDasharray="5 4" isAnimationActive={false} />
                  <Line type="monotone" dataKey="tsb" name="TSB" stroke="var(--ink)" dot={false} strokeWidth={1.5} strokeDasharray="1 4" isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
              {pmc.data && pmc.data.skipped_activities > 0 && (
                <p className="muted">{pmc.data.skipped_activities} session(s) excluded for lack of settings.</p>
              )}
            </>
          ) : (
            <p className="muted" style={{ margin: 0 }}>No load calculated. Import .FIT files in the Sessions tab, then fill in your settings.</p>
          )}
        </div>
      </section>

      <section className="section">
        <h2>Volume, last 12 weeks</h2>
        <div className="panel">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={bars} margin={{ left: -20, right: 4, top: 4 }}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis dataKey="label" tick={TICK} interval="preserveStartEnd" tickLine={false} />
              <YAxis tick={TICK} tickLine={false} axisLine={false} unit=" h" />
              <Tooltip contentStyle={TIP} formatter={(v: number, n: string) => [`${v} h`, SPORT_LABEL[n as Sport]]} />
              {SPORTS.map((s) => (
                <Bar key={s} dataKey={s} stackId="v" fill={COLOR[s]} isAnimationActive={false} />
              ))}
            </BarChart>
          </ResponsiveContainer>
          <div className="legend num" style={{ marginTop: "0.6rem" }}>
            {SPORTS.map((s) => (
              <span key={s}>
                <i className={`dot c-${s}`} />
                {SPORT_LABEL[s]}
              </span>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
