import { useState } from "react";
import { api, type PlannedWorkout, type Sport } from "../api";
import Card from "../components/Card";
import MonthCalendar from "../components/MonthCalendar";
import { SPORT_LABEL, mondayOf, todayIso, weekdayDate } from "../format";
import { addDays } from "../health";
import { useResource } from "../hooks";
import { MANUAL } from "../theme";

const SPORTS: Sport[] = ["swim", "bike", "run", "other"];

/** Planned sessions of the current week (Monday to Sunday). */
export const weekPath = (today: string) => {
  const monday = mondayOf(today);
  return `/plan/workouts?from_day=${monday}&to_day=${addDays(monday, 6)}`;
};

/** Workouts screen: month calendar, then plan a session (sport + free title) and list/delete this week's. */
export function PlanCard({ onUnauthorized }: { onUnauthorized: () => void }) {
  const today = todayIso();
  const planned = useResource<PlannedWorkout[]>(weekPath(today), onUnauthorized);
  const [day, setDay] = useState(today);
  const [sport, setSport] = useState<Sport>("run");
  const [title, setTitle] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const rows = planned.data ?? [];

  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      setMsg(null);
      await planned.reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error");
    }
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await api("/plan/workouts", { method: "POST", body: JSON.stringify({ day, sport, title: title.trim() }) });
      setTitle("");
    });
  };

  return (
    <>
      <MonthCalendar onUnauthorized={onUnauthorized} refresh={planned.data} />
      <Card title="Plan this week" cols={2} tag={`${rows.length} planned`} source={MANUAL}>
        {planned.error && <p className="error">{planned.error}</p>}
        {msg && <p className="error">{msg}</p>}
        <ul className="list">
          {rows.map((w) => (
            <li key={w.id} className={`session ${w.sport}`}>
              <div className="session-head static">
                <span>{w.title}</span>
                <button
                  className="x"
                  aria-label={`Delete ${w.title}`}
                  onClick={() => void run(() => api(`/plan/workouts/${w.id}`, { method: "DELETE" }))}
                >
                  ×
                </button>
              </div>
              <div className="session-meta num">
                {weekdayDate(w.day)} · {SPORT_LABEL[w.sport]}
              </div>
            </li>
          ))}
        </ul>
        {planned.data && rows.length === 0 && <p className="muted">Nothing planned this week.</p>}
        <form onSubmit={add} className="stack">
          <div className="row">
            <label>
              Day
              <input type="date" value={day} onChange={(e) => setDay(e.target.value)} required />
            </label>
            <label>
              Sport
              <select value={sport} onChange={(e) => setSport(e.target.value as Sport)}>
                {SPORTS.map((s) => (
                  <option key={s} value={s}>{SPORT_LABEL[s]}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
          </label>
          <button type="submit">Add session</button>
        </form>
      </Card>
    </>
  );
}

/** Today screen: month calendar, then the read-only list of this week's planned sessions. */
export function PlannedCard({ onUnauthorized }: { onUnauthorized: () => void }) {
  const planned = useResource<PlannedWorkout[]>(weekPath(todayIso()), onUnauthorized);
  const rows = planned.data ?? [];
  return (
    <>
      <MonthCalendar onUnauthorized={onUnauthorized} />
      <Card title="Planned this week" cols={2} tag={planned.data ? `${rows.length} planned` : undefined} source={MANUAL}>
        {planned.error && <p className="error">{planned.error}</p>}
        {planned.data && rows.length === 0 && <p className="muted">Nothing planned. Add sessions in Workouts.</p>}
        <ul className="list">
          {rows.map((w) => (
            <li key={w.id} className={`session ${w.sport}`}>
              <div className="session-head static">
                <span>{w.title}</span>
                <span className="num">{SPORT_LABEL[w.sport]}</span>
              </div>
              <div className="session-meta num">{weekdayDate(w.day)}</div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
