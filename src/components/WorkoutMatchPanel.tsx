import { useEffect, useState } from "react";
import { api, type Activity} from "../api";
import Card from "./Card";
import { SPORT_LABEL, hm, km, weekdayDate } from "../format";

type Suggestion = {
  planned_workout_id: number;
  activity_id: number;
  confidence: number;
  planned_workout: {
    day: string;
    sport: Activity["sport"];
    title: string;
    target_duration_min: number | null;
    target_distance_m: number | null;
  };
  activity: {
    start_time: string;
    sport: Activity["sport"];
    duration_s: number;
    distance_m: number | null;
    indoor: boolean;
  };
};

type Match = {
  id: number;
  planned_workout_id: number;
  activity_id: number;
  method: "automatic" | "manual";
  confidence: number | null;
  planned_workout: { day: string; sport: string; title: string };
  activity: { start_time: string; sport: string; duration_s: number; distance_m: number | null; indoor: boolean };
};

const day = (iso: string) => {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

export default function WorkoutMatchPanel({
  onUnauthorized,
  onChanged,
}: {
  onUnauthorized: () => void;
  onChanged: () => Promise<void>;
}) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const from = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 14);
    return day(d.toISOString());
  })();
  const to = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return day(d.toISOString());
  })();

  const reload = async () => {
    try {
      const [s, m] = await Promise.all([
        api<Suggestion[]>(`/plan/matches/suggestions?from_day=${from}&to_day=${to}`),
        api<Match[]>(`/plan/matches?from_day=${from}&to_day=${to}`),
      ]);
      setSuggestions(s);
      setMatches(m);
      setError(null);
    } catch (e) {
      if ((e as { status?: number }).status === 401) onUnauthorized();
      setError(e instanceof Error ? e.message : "Erreur de chargement");
    }
  };

  useEffect(() => { void reload(); }, []);

  const action = async (path: string, method: string, body?: unknown) => {
    setBusy(true);
    try {
      await api(path, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
      });

      await reload();
      await onChanged();
      await reload();
    } catch (e) {
      if ((e as { status?: number }).status === 401) onUnauthorized();
      setError(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Planned / completed matching" cols={2} tag={`${suggestions.length} suggestions`} source="Training plan · Garmin">
      {error && <p className="error">{error}</p>}
      <h3>Suggestions to validate</h3>
      {suggestions.length === 0 && <p className="muted">No matching suggestions in this period.</p>}
      <ul className="list">
        {suggestions.map((s) => (
          <li className={`session ${s.planned_workout.sport}`} key={`${s.planned_workout_id}-${s.activity_id}`}>
            <b>{s.planned_workout.title}</b>
            <div className="session-meta">
              {weekdayDate(s.planned_workout.day)} · {SPORT_LABEL[s.planned_workout.sport]}
            </div>
            <div className="session-meta num">
              Planned: {s.planned_workout.target_duration_min ? `${s.planned_workout.target_duration_min} min` : "duration not set"}
              {s.planned_workout.target_distance_m ? ` · ${km(s.planned_workout.target_distance_m)}` : ""}
            </div>
            <div className="session-meta num">
              Activity: {hm(s.activity.duration_s)} · {km(s.activity.distance_m)} · confidence {Math.round(s.confidence * 100)}%
            </div>
            <div className="row">
              <button disabled={busy} onClick={() => void action("/plan/matches", "POST", {
                planned_workout_id: s.planned_workout_id,
                activity_id: s.activity_id,
                method: "automatic",
                confidence: s.confidence,
              })}>Confirm</button>
              <button className="ghost" disabled={busy} onClick={() => void action("/plan/matches/reject", "POST", {
                planned_workout_id: s.planned_workout_id,
                activity_id: s.activity_id,
              })}>Reject</button>
            </div>
          </li>
        ))}
      </ul>
      <h3>Confirmed matches</h3>
      {matches.length === 0 && <p className="muted">No confirmed matches yet.</p>}
      <ul className="list">
        {matches.map((m) => (
          <li className={`session ${m.planned_workout.sport}`} key={m.id}>
            <b>{m.planned_workout.title}</b>
            <div className="session-meta">{weekdayDate(m.planned_workout.day)} · {SPORT_LABEL[m.planned_workout.sport as Activity["sport"]]}</div>
            <div className="session-meta num">{hm(m.activity.duration_s)} · {km(m.activity.distance_m)} · {m.method}</div>
            <button className="ghost" disabled={busy} onClick={() => void action(`/plan/matches/${m.id}`, "DELETE")}>Remove association</button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
