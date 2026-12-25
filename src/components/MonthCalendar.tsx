import { useEffect, useState } from "react";
import type { Activity, Phase, PlannedWorkout, Race } from "../api";
import { SPORT_LABEL, hm, km, shortDate, todayIso, weekdayDate } from "../format";
import { addDays } from "../health";
import { useResource } from "../hooks";
import { GARMIN, MANUAL } from "../theme";
import Card from "./Card";
import "./calendar.css";

type Props = { onUnauthorized: () => void; refresh?: unknown };

/** Local calendar day of a UTC timestamp. */
const localDay = (iso: string) => {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

/** Monday-to-Sunday grid covering the month "YYYY-MM". */
const gridDays = (month: string) => {
  const first = `${month}-01`;
  const offset = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const [y, m] = month.split("-").map(Number);
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const start = addDays(first, -offset);
  return Array.from({ length: Math.ceil((offset + length) / 7) * 7 }, (_, i) => addDays(start, i));
};

const shiftMonth = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};

/** A planned session is done if an activity of the same sport exists that day (one for one). */
const matchDay = (done: Activity[], planned: PlannedWorkout[]) => {
  const free = [...done];
  const plan = planned.map((p) => {
    const i = free.findIndex((a) => a.sport === p.sport);
    return { p, activity: i >= 0 ? free.splice(i, 1)[0] : undefined };
  });
  return { plan, extra: free };
};

function Month({ month, showPhases, onUnauthorized, refresh }: Props & { month: string; showPhases: boolean }) {
  const days = gridDays(month);
  const from = days[0];
  const to = days[days.length - 1];
  // One day of margin: the API filters in UTC, the grid uses local days.
  const acts = useResource<Activity[]>(`/activities?from_day=${addDays(from, -1)}&to_day=${addDays(to, 1)}&limit=200`, onUnauthorized);
  const planned = useResource<PlannedWorkout[]>(`/plan/workouts?from_day=${from}&to_day=${to}`, onUnauthorized);
  const races = useResource<Race[]>("/plan/races", onUnauthorized);
  const phases = useResource<Phase[]>("/plan/phases", onUnauthorized);
  const today = todayIso();
  const [selected, setSelected] = useState(today.startsWith(month) ? today : `${month}-01`);

  const reloadActs = acts.reload;
  const reloadPlanned = planned.reload;
  useEffect(() => {
    void reloadActs();
    void reloadPlanned();
  }, [refresh, reloadActs, reloadPlanned]);

  const info = (day: string) => ({
    ...matchDay(
      (acts.data ?? []).filter((a) => localDay(a.start_time) === day),
      (planned.data ?? []).filter((p) => p.day === day),
    ),
    races: (races.data ?? []).filter((r) => r.race_date === day),
    phases: showPhases ? (phases.data ?? []).filter((p) => p.start_day <= day && day <= p.end_day) : [],
  });
  const sel = info(selected);
  const errors = [acts.error, planned.error, races.error, phases.error].filter(Boolean);

  return (
    <>
      {errors.map((e, i) => <p key={i} className="error">{e}</p>)}
      <div className="cal">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d} className="cal-dow">{d}</span>)}
        {days.map((day) => {
          const d = info(day);
          return (
            <button
              key={day}
              type="button"
              className={`cal-day${day.startsWith(month) ? "" : " out"}${day === today ? " today" : ""}`}
              aria-pressed={day === selected}
              aria-label={`${weekdayDate(day)}: ${d.extra.length + d.plan.filter((x) => x.activity).length} done, ${d.plan.length} planned${d.races.map((r) => `, race ${r.name}`).join("")}`}
              onClick={() => setSelected(day)}
            >
              <span className="num">{Number(day.slice(8))}</span>
              {d.phases.map((p) => (
                <span key={p.id} className="cal-phase">{p.start_day === day || day.endsWith("-01") ? p.name : ""}</span>
              ))}
              {d.races.map((r) => <span key={r.id} className="cal-chip race">{r.name}</span>)}
              {d.plan.map(({ p, activity }) => (
                <span key={`p${p.id}`} className={`cal-chip ${activity ? "done" : "planned"}`}>
                  {activity ? "✓ " : ""}{SPORT_LABEL[p.sport]}
                </span>
              ))}
              {d.extra.map((a) => <span key={a.id} className="cal-chip done">{SPORT_LABEL[a.sport]}</span>)}
            </button>
          );
        })}
      </div>

      <div className="stack">
        <p><b>{weekdayDate(selected)}</b></p>
        <ul className="list">
          {sel.races.map((r) => (
            <li key={r.id} className="session other">Race: {r.name}{r.distance ? ` (${r.distance})` : ""}</li>
          ))}
          {sel.plan.map(({ p, activity }) => (
            <li key={p.id} className={`session ${p.sport}`}>
              <b>{p.title}</b>
              <div className="session-meta num">
                {SPORT_LABEL[p.sport]}, {activity ? `done in ${hm(activity.duration_s)}` : selected < today ? "not done" : "planned"}
              </div>
            </li>
          ))}
          {sel.extra.map((a) => (
            <li key={a.id} className={`session ${a.sport}`}>
              <b>{SPORT_LABEL[a.sport]}{a.indoor ? " (indoor)" : ""}</b>
              <div className="session-meta num">{[hm(a.duration_s), km(a.distance_m)].filter(Boolean).join(", ")}</div>
            </li>
          ))}
        </ul>
        {sel.phases.map((p) => (
          <p key={p.id} className="muted">Phase: {p.name} ({shortDate(p.start_day)} to {shortDate(p.end_day)})</p>
        ))}
        {!sel.races.length && !sel.plan.length && !sel.extra.length && <p className="muted">No session this day.</p>}
      </div>
    </>
  );
}

/** Month view of done and planned sessions, races and (optionally) phases. */
export default function MonthCalendar({ onUnauthorized, refresh }: Props) {
  const [month, setMonth] = useState(todayIso().slice(0, 7));
  const [showPhases, setShowPhases] = useState(false);
  const title = new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <Card title="Calendar" cols={4} tag={title} source={`${GARMIN} · ${MANUAL} · Race plan`}>
      <div className="cal-bar">
        <button type="button" className="ghost" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
        <button type="button" className="ghost" onClick={() => setMonth(todayIso().slice(0, 7))}>This month</button>
        <button type="button" className="ghost" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
        <label className="check">
          <input type="checkbox" checked={showPhases} onChange={(e) => setShowPhases(e.target.checked)} />
          <span>Show phases</span>
        </label>
      </div>
      {/* key: a new month remounts, so a late response cannot overwrite it */}
      <Month key={month} month={month} showPhases={showPhases} onUnauthorized={onUnauthorized} refresh={refresh} />
    </Card>
  );
}
