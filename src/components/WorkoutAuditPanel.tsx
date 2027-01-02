
import { useEffect, useState } from "react";
import {
  api,
  type WorkoutMatchAudit,
  type WorkoutMatchComparison,
} from "../api";
import Card from "./Card";
import { SPORT_LABEL, hm, km, weekdayDate, todayIso } from "../format";
import { addDays } from "../health";


const signedPercent = (value: number | null) =>
  value === null
    ? ""
    : ` (${value > 0 ? "+" : ""}${value.toFixed(1)} %)`;

const durationDelta = (seconds: number | null) => {
  if (seconds === null) return "Target not set";
  const sign = seconds > 0 ? "+" : seconds < 0 ? "−" : "";
  return `${sign}${hm(Math.abs(seconds))}`;
};

const distanceDelta = (meters: number | null) => {
  if (meters === null) return "Target not set";
  const sign = meters > 0 ? "+" : meters < 0 ? "−" : "";
  return `${sign}${km(Math.abs(meters))}`;
};

const DISPLAY_LIMIT = 2;

export default function WorkoutAuditPanel({
  onUnauthorized,
}: {
  onUnauthorized: () => void;
}) {
  const today = todayIso();
  const from = addDays(today, -27);
  const to = addDays(today, 7);

  const [audit, setAudit] = useState<WorkoutMatchAudit | null>(null);
  const [comparisons, setComparisons] = useState<WorkoutMatchComparison[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  const visibleActivities = [...(audit?.unmatched_activities ?? [])]
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, showAll ? audit?.unmatched_activities.length : DISPLAY_LIMIT);
  const visiblePastWorkouts = [...(audit?.past_workouts_without_activity ?? [])]
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, showAll ? audit?.past_workouts_without_activity.length : DISPLAY_LIMIT);
  const visibleCancelledWorkouts = [...(audit?.cancelled_workouts ?? [])]
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, showAll ? audit?.cancelled_workouts.length : DISPLAY_LIMIT);
  const visibleComparisons = [...comparisons]
    .sort((a, b) => b.planned_workout.day.localeCompare(a.planned_workout.day))
    .slice(0, showAll ? comparisons.length : DISPLAY_LIMIT);
  const hasMore =
    (audit?.unmatched_activities.length ?? 0) > DISPLAY_LIMIT ||
    (audit?.past_workouts_without_activity.length ?? 0) > DISPLAY_LIMIT ||
    (audit?.cancelled_workouts.length ?? 0) > DISPLAY_LIMIT ||
    comparisons.length > DISPLAY_LIMIT;

  const reload = async () => {
    setLoading(true);
    try {
      const [auditData, comparisonData] = await Promise.all([
        api<WorkoutMatchAudit>(
          `/plan/matches/audit?from_day=${from}&to_day=${to}`,
        ),
        api<WorkoutMatchComparison[]>(
          `/plan/matches/comparison?from_day=${from}&to_day=${to}`,
        ),
      ]);

      setAudit(auditData);
      setComparisons(comparisonData);
      setShowAll(false);
      setError(null);
    } catch (e) {
      if ((e as { status?: number }).status === 401) onUnauthorized();
      setError(e instanceof Error ? e.message : "Loading error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  return (
    <Card
      title="Workout audit"
      cols={2}
      tag={loading ? "Loading" : `${comparisons.length} comparisons`}
      source="Training plan · Garmin"
    >
      <p className="muted">
        Period analyzed: {weekdayDate(from)} – {weekdayDate(to)}.
        Flagged items need review; they are not automatically considered
        missed workouts.
      </p>

      {error && <p className="error">{error}</p>}

      {audit && (
        <>
          <div className="stats num">
            <div>
              <b>{audit.summary.unmatched_activities}</b>
              <span className="muted">Unmatched activities</span>
            </div>
            <div>
              <b>{audit.summary.past_workouts_without_activity}</b>
              <span className="muted">Past workouts to review</span>
            </div>
            <div>
              <b>{audit.summary.cancelled_workouts}</b>
              <span className="muted">Cancelled workouts</span>
            </div>
          </div>

          <h3>Activities without a matched workout</h3>
          {audit.unmatched_activities.length === 0 ? (
            <p className="muted">All activities in this period are matched.</p>
          ) : (
            <ul className="list">
              {visibleActivities.map((activity) => (
                <li className={`session ${activity.sport}`} key={activity.id}>
                  <b>{SPORT_LABEL[activity.sport]}</b>
                  <div className="session-meta">
                    {weekdayDate(activity.day)}
                    {activity.indoor ? " · Indoor" : " · Outdoor"}
                  </div>
                  <div className="session-meta num">
                    {hm(activity.duration_s)} · {km(activity.distance_m)}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <h3>Past workouts without a matched activity</h3>
          {audit.past_workouts_without_activity.length === 0 ? (
            <p className="muted">No past workouts to review.</p>
          ) : (
            <ul className="list">
              {visiblePastWorkouts.map((workout) => (
                <li className={`session ${workout.sport}`} key={workout.id}>
                  <b>{workout.title}</b>
                  <div className="session-meta">
                    {weekdayDate(workout.day)} · {SPORT_LABEL[workout.sport]}
                  </div>
                  <div className="session-meta num">
                    {workout.target_duration_min !== null
                      ? `${workout.target_duration_min} min planned`
                      : "Target duration not set"}
                    {workout.target_distance_m !== null
                      ? ` · ${km(workout.target_distance_m)}`
                      : ""}
                  </div>
                  <div className="session-meta">Review manually</div>
                </li>
              ))}
            </ul>
          )}

          <h3>Cancelled workouts</h3>
          {audit.cancelled_workouts.length === 0 ? (
            <p className="muted">No cancelled workouts in this period.</p>
          ) : (
            <ul className="list">
              {visibleCancelledWorkouts.map((workout) => (
                <li className={`session ${workout.sport}`} key={workout.id}>
                  <b>{workout.title}</b>
                  <div className="session-meta">
                    {weekdayDate(workout.day)} · {SPORT_LABEL[workout.sport]}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <h3>Planned / completed</h3>
      {comparisons.length === 0 ? (
        <p className="muted">
          No confirmed matches to compare in this period.
        </p>
      ) : (
        <ul className="list">
          {visibleComparisons.map((item) => {
            const duration = item.comparison.duration;
            const distance = item.comparison.distance;

            return (
              <li
                className={`session ${item.planned_workout.sport}`}
                key={item.match_id}
              >
                <b>{item.planned_workout.title}</b>
                <div className="session-meta">
                  {weekdayDate(item.planned_workout.day)} ·{" "}
                  {SPORT_LABEL[item.planned_workout.sport]}
                </div>

                <div className="session-meta num">
                  Duration:{" "}
                  {duration.target_s !== null
                    ? hm(duration.target_s)
                    : "not set"}{" "}
                  planned · {hm(duration.actual_s)} completed
                </div>
                <div className="session-meta num">
                  Duration difference: {durationDelta(duration.delta_s)}
                  {signedPercent(duration.delta_pct)}
                </div>

                <div className="session-meta num">
                  Distance:{" "}
                  {distance.target_m !== null
                    ? km(distance.target_m)
                    : "not set"}{" "}
                  planned · {km(distance.actual_m)} completed
                </div>
                <div className="session-meta num">
                  Distance difference: {distanceDelta(distance.delta_m)}
                  {signedPercent(distance.delta_pct)}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {hasMore && (
        <button className="ghost" type="button" onClick={() => setShowAll(!showAll)}>
          {showAll ? "Show fewer" : "Show more"}
        </button>
      )}
      <button className="ghost" type="button" onClick={() => void reload()} disabled={loading}>
        Refresh audit
      </button>
    </Card>
  );
}
