
import { useState } from "react";
import {
  api,
  type PlannedWorkout,
  type Sport,
  type Phase,
  type WorkoutIntensity,
  type WorkoutPriority,
  type WorkoutSource,
  type WorkoutStatus,
} from "../api";
import Card from "../components/Card";
import MonthCalendar from "../components/MonthCalendar";
import { SPORT_LABEL, mondayOf, todayIso, weekdayDate } from "../format";
import { addDays } from "../health";
import { useResource } from "../hooks";
import { MANUAL } from "../theme";

const SPORTS: Sport[] = ["swim", "bike", "run", "other"];

const INTENSITIES: { value: WorkoutIntensity; label: string }[] = [
  { value: "recovery", label: "Recovery" },
  { value: "easy", label: "Easy" },
  { value: "endurance", label: "Endurance" },
  { value: "tempo", label: "Tempo" },
  { value: "threshold", label: "Threshold" },
  { value: "interval", label: "Intervals" },
  { value: "race", label: "Race pace" },
];

const PRIORITIES: { value: WorkoutPriority; label: string }[] = [
  { value: "key", label: "Key session" },
  { value: "normal", label: "Normal" },
  { value: "optional", label: "Optional" },
];

const SOURCES: { value: WorkoutSource; label: string }[] = [
  { value: "coach", label: "Coach" },
  { value: "club", label: "Club" },
  { value: "personal", label: "Personal" },
];

export const weekPath = (today: string) => {
  const monday = mondayOf(today);
  return `/plan/workouts?from_day=${monday}&to_day=${addDays(monday, 6)}`;
};

const durationLabel = (minutes: number | null) => {
  if (minutes === null) return null;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return hours > 0
    ? `${hours}h${mins ? ` ${mins}min` : ""}`
    : `${mins} min`;
};

const distanceLabel = (meters: number | null) => {
  if (meters === null) return null;
  return meters >= 1000
    ? `${(meters / 1000).toLocaleString("fr-FR")} km`
    : `${meters} m`;
};

const intensityLabel = (value: WorkoutIntensity | null) =>
  INTENSITIES.find((item) => item.value === value)?.label ?? null;

const sourceLabel = (value: WorkoutSource) =>
  SOURCES.find((item) => item.value === value)?.label ?? value;

const priorityLabel = (value: WorkoutPriority) =>
  PRIORITIES.find((item) => item.value === value)?.label ?? value;

type FormState = {
  day: string;
  sport: Sport;
  title: string;
  description: string;
  duration: string;
  distance: string;
  intensity: WorkoutIntensity | "";
  objective: string;
  priority: WorkoutPriority;
  source: WorkoutSource;
  status: WorkoutStatus;
  phaseId: string;
};

const emptyForm = (day: string): FormState => ({
  day,
  sport: "run",
  title: "",
  description: "",
  duration: "",
  distance: "",
  intensity: "",
  objective: "",
  priority: "normal",
  source: "personal",
  status: "planned",
  phaseId: "",
});

function formFromWorkout(w: PlannedWorkout): FormState {
  return {
    day: w.day,
    sport: w.sport,
    title: w.title,
    description: w.description ?? "",
    duration: w.target_duration_min?.toString() ?? "",
    distance: w.target_distance_m?.toString() ?? "",
    intensity: w.intensity ?? "",
    objective: w.objective ?? "",
    priority: w.priority,
    source: w.source,
    status: w.status,
    phaseId: w.phase_id?.toString() ?? "",
  };
}

/** Planned sessions of the current week, with editable training details. */
export function PlanCard({ onUnauthorized }: { onUnauthorized: () => void }) {
  const today = todayIso();
  const planned = useResource<PlannedWorkout[]>(weekPath(today), onUnauthorized);
  const phases = useResource<Phase[]>("/plan/phases", onUnauthorized);

  const [form, setForm] = useState<FormState>(emptyForm(today));
  const [editingId, setEditingId] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const rows = planned.data ?? [];

  const resetForm = () => {
    setForm(emptyForm(today));
    setEditingId(null);
  };

  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      setMsg(null);
      await planned.reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error");
    }
  };

  const update = <K extends keyof FormState>(
    key: K,
    value: FormState[K],
    ) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.title.trim()) return;

    const payload = {
      day: form.day,
      sport: form.sport,
      title: form.title.trim(),
      description: form.description.trim() || null,
      target_duration_min: form.duration ? Number(form.duration) : null,
      target_distance_m: form.distance ? Number(form.distance) : null,
      intensity: form.intensity || null,
      objective: form.objective.trim() || null,
      priority: form.priority,
      source: form.source,
      status: form.status,
      phase_id: form.phaseId ? Number(form.phaseId) : null,
    };

    void run(async () => {
      if (editingId !== null) {
        await api(`/plan/workouts/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await api("/plan/workouts", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      resetForm();
    });
  };

  const edit = (workout: PlannedWorkout) => {
    setEditingId(workout.id);
    setForm(formFromWorkout(workout));
    setMsg(null);
  };

  const toggleCancelled = (workout: PlannedWorkout) => {
    const payload = {
      day: workout.day,
      sport: workout.sport,
      title: workout.title,
      description: workout.description,
      target_duration_min: workout.target_duration_min,
      target_distance_m: workout.target_distance_m,
      intensity: workout.intensity,
      objective: workout.objective,
      priority: workout.priority,
      source: workout.source,
      status: workout.status === "cancelled" ? "planned" : "cancelled",
      phase_id: workout.phase_id,
    };

    void run(() =>
      api(`/plan/workouts/${workout.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    );
  };

  return (
    <>
      <MonthCalendar onUnauthorized={onUnauthorized} refresh={planned.data} />

      
      <Card
        title="Planned sessions"
        cols={2}
        tag={`${rows.length} planned`}
        source={MANUAL}
      >
        {planned.error && <p className="error">{planned.error}</p>}

        <ul className="list">
          {rows.map((w) => {
            const details = [
              durationLabel(w.target_duration_min),
              distanceLabel(w.target_distance_m),
              intensityLabel(w.intensity),
            ].filter(Boolean);

            return (
              <li
                key={w.id}
                className={`session ${w.sport}`}
                style={w.status === "cancelled" ? { opacity: 0.55 } : undefined}
              >
                <div className="session-head static">
                  <span>{w.title}</span>
                  <span className="row">
                    <button type="button" className="ghost" onClick={() => edit(w)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="x"
                      aria-label={`Delete ${w.title}`}
                      onClick={() =>
                        void run(() =>
                          api(`/plan/workouts/${w.id}`, { method: "DELETE" }),
                        )
                      }
                    >
                      ×
                    </button>
                  </span>
                </div>
                <div className="session-meta num">
                  {weekdayDate(w.day)} · {SPORT_LABEL[w.sport]}
                </div>
                {details.length > 0 && (
                  <div className="session-meta">{details.join(" · ")}</div>
                )}
                <div className="session-meta">
                  {sourceLabel(w.source)} · {priorityLabel(w.priority)}
                  {w.status === "cancelled" ? " · Cancelled" : ""}
                </div>
                {w.objective && <div className="session-meta">{w.objective}</div>}
                {w.description && <p className="muted">{w.description}</p>}
                <button
                  type="button"
                  className="ghost"
                  onClick={() => toggleCancelled(w)}
                >
                  {w.status === "cancelled" ? "Restore session" : "Cancel session"}
                </button>
              </li>
            );
          })}
        </ul>

        {planned.data && rows.length === 0 && (
          <p className="muted">Nothing planned this week.</p>
        )}
      </Card>

      <Card
        title={editingId !== null ? "Edit planned session" : "Add a planned session"}
        cols={2}
        source={MANUAL}
      >
        {phases.error && <p className="error">Phases: {phases.error}</p>}
        {msg && <p className="error">{msg}</p>}

        <form onSubmit={submit} className="stack">
          <h3>{editingId !== null ? "Edit session" : "Add a session"}</h3>

            <div className="row">
            <label>
                Day
                <input
                type="date"
                value={form.day}
                onChange={(e) => update("day", e.target.value)}
                required
                />
            </label>

            <label>
                Sport
                <select
                value={form.sport}
                onChange={(e) => update("sport", e.target.value as Sport)}
                >
                {SPORTS.map((s) => (
                    <option key={s} value={s}>
                    {SPORT_LABEL[s]}
                    </option>
                ))}
                </select>
            </label>
            </div>

            <label>
            Title
            <input
                value={form.title}
                onChange={(e) => update("title", e.target.value)}
                maxLength={120}
                required
            />
            </label>

            <label>
            Description / instructions
            <textarea
                value={form.description}
                onChange={(e) => update("description", e.target.value)}
                maxLength={4000}
                rows={3}
            />
            </label>

            <div className="row">
            <label>
                Target duration (min)
                <input
                type="number"
                min="1"
                max="1440"
                value={form.duration}
                onChange={(e) => update("duration", e.target.value)}
                />
            </label>

            <label>
                Target distance (m)
                <input
                type="number"
                min="1"
                max="500000"
                value={form.distance}
                onChange={(e) => update("distance", e.target.value)}
                />
            </label>
            </div>

            <label>
            Intensity
            <select
                value={form.intensity}
                onChange={(e) =>
                update("intensity", e.target.value as WorkoutIntensity | "")
                }
            >
                <option value="">Not specified</option>
                {INTENSITIES.map((item) => (
                <option key={item.value} value={item.value}>
                    {item.label}
                </option>
                ))}
            </select>
            </label>

            <label>
            Objective
            <input
                value={form.objective}
                onChange={(e) => update("objective", e.target.value)}
                maxLength={200}
                placeholder="Technique, endurance, strength..."
            />
            </label>

            <div className="row">
            <label>
                Priority
                <select
                value={form.priority}
                onChange={(e) =>
                    update("priority", e.target.value as WorkoutPriority)
                }
                >
                {PRIORITIES.map((item) => (
                    <option key={item.value} value={item.value}>
                    {item.label}
                    </option>
                ))}
                </select>
            </label>

            <label>
                Source
                <select
                value={form.source}
                onChange={(e) =>
                    update("source", e.target.value as WorkoutSource)
                }
                >
                {SOURCES.map((item) => (
                    <option key={item.value} value={item.value}>
                    {item.label}
                    </option>
                ))}
                </select>
            </label>
            </div>

            <label>
            Training phase
            <select
                value={form.phaseId}
                onChange={(e) => update("phaseId", e.target.value)}
            >
                <option value="">No phase</option>
                {(phases.data ?? []).map((phase) => (
                <option key={phase.id} value={phase.id}>
                    {phase.name}
                </option>
                ))}
            </select>
            </label>

            <div className="row">
            <button type="submit">
                {editingId !== null ? "Save changes" : "Add session"}
            </button>

            {editingId !== null && (
                <button type="button" className="ghost" onClick={resetForm}>
                Stop editing
                </button>
            )}
            </div>
        </form>
      </Card>

    </>
  );
}

/** Today screen: read-only list of this week's planned sessions. */
export function PlannedCard({
  onUnauthorized,
}: {
  onUnauthorized: () => void;
}) {
  const planned = useResource<PlannedWorkout[]>(
    weekPath(todayIso()),
    onUnauthorized,
  );

  const rows = planned.data ?? [];

  return (
    <>
      <MonthCalendar onUnauthorized={onUnauthorized} />
      <Card
        title="Planned this week"
        cols={2}
        tag={planned.data ? `${rows.length} planned` : undefined}
        source={MANUAL}
      >
        {planned.error && <p className="error">{planned.error}</p>}

        {planned.data && rows.length === 0 && (
          <p className="muted">Nothing planned. Add sessions in Workouts.</p>
        )}

        <ul className="list">
          {rows.map((w) => (
            <li
              key={w.id}
              className={`session ${w.sport}`}
              style={w.status === "cancelled" ? { opacity: 0.55 } : undefined}
            >
              <div className="session-head static">
                <span>{w.title}</span>
                <span className="num">{SPORT_LABEL[w.sport]}</span>
              </div>

              <div className="session-meta num">{weekdayDate(w.day)}</div>

              <div className="session-meta">
                {[
                  durationLabel(w.target_duration_min),
                  distanceLabel(w.target_distance_m),
                  intensityLabel(w.intensity),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>

              {w.status === "cancelled" && (
                <div className="session-meta">Cancelled</div>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
