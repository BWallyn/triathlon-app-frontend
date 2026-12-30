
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
  if (seconds === null) return "Cible non renseignée";
  const sign = seconds > 0 ? "+" : seconds < 0 ? "−" : "";
  return `${sign}${hm(Math.abs(seconds))}`;
};

const distanceDelta = (meters: number | null) => {
  if (meters === null) return "Cible non renseignée";
  const sign = meters > 0 ? "+" : meters < 0 ? "−" : "";
  return `${sign}${km(Math.abs(meters))}`;
};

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
      setError(null);
    } catch (e) {
      if ((e as { status?: number }).status === 401) onUnauthorized();
      setError(e instanceof Error ? e.message : "Erreur de chargement");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  return (
    <Card
      title="Contrôle des séances"
      cols={2}
      tag={loading ? "Chargement" : `${comparisons.length} comparaisons`}
      source="Planification · Garmin"
    >
      <p className="muted">
        Période analysée : {weekdayDate(from)} – {weekdayDate(to)}.
        Les éléments signalés nécessitent une vérification ; ils ne sont pas
        automatiquement considérés comme des séances manquées.
      </p>

      {error && <p className="error">{error}</p>}

      {audit && (
        <>
          <div className="stats num">
            <div>
              <b>{audit.summary.unmatched_activities}</b>
              <span className="muted">Activités non associées</span>
            </div>
            <div>
              <b>{audit.summary.past_workouts_without_activity}</b>
              <span className="muted">Séances passées à vérifier</span>
            </div>
            <div>
              <b>{audit.summary.cancelled_workouts}</b>
              <span className="muted">Séances annulées</span>
            </div>
          </div>

          <h3>Activités sans séance associée</h3>
          {audit.unmatched_activities.length === 0 ? (
            <p className="muted">Toutes les activités de cette période sont associées.</p>
          ) : (
            <ul className="list">
              {audit.unmatched_activities.map((activity) => (
                <li className={`session ${activity.sport}`} key={activity.id}>
                  <b>{SPORT_LABEL[activity.sport]}</b>
                  <div className="session-meta">
                    {weekdayDate(activity.day)}
                    {activity.indoor ? " · Intérieur" : " · Extérieur"}
                  </div>
                  <div className="session-meta num">
                    {hm(activity.duration_s)} · {km(activity.distance_m)}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <h3>Séances passées sans réalisation associée</h3>
          {audit.past_workouts_without_activity.length === 0 ? (
            <p className="muted">Aucune séance passée à vérifier.</p>
          ) : (
            <ul className="list">
              {audit.past_workouts_without_activity.map((workout) => (
                <li className={`session ${workout.sport}`} key={workout.id}>
                  <b>{workout.title}</b>
                  <div className="session-meta">
                    {weekdayDate(workout.day)} · {SPORT_LABEL[workout.sport]}
                  </div>
                  <div className="session-meta num">
                    {workout.target_duration_min !== null
                      ? `${workout.target_duration_min} min prévues`
                      : "Durée cible non renseignée"}
                    {workout.target_distance_m !== null
                      ? ` · ${km(workout.target_distance_m)}`
                      : ""}
                  </div>
                  <div className="session-meta">À vérifier manuellement</div>
                </li>
              ))}
            </ul>
          )}

          <h3>Séances annulées</h3>
          {audit.cancelled_workouts.length === 0 ? (
            <p className="muted">Aucune séance annulée sur cette période.</p>
          ) : (
            <ul className="list">
              {audit.cancelled_workouts.map((workout) => (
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

      <h3>Prévu / réalisé</h3>
      {comparisons.length === 0 ? (
        <p className="muted">
          Aucune association confirmée à comparer sur cette période.
        </p>
      ) : (
        <ul className="list">
          {comparisons.map((item) => {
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
                  Durée :{" "}
                  {duration.target_s !== null
                    ? hm(duration.target_s)
                    : "non définie"}{" "}
                  prévue · {hm(duration.actual_s)} réalisée
                </div>
                <div className="session-meta num">
                  Écart durée : {durationDelta(duration.delta_s)}
                  {signedPercent(duration.delta_pct)}
                </div>

                <div className="session-meta num">
                  Distance :{" "}
                  {distance.target_m !== null
                    ? km(distance.target_m)
                    : "non définie"}{" "}
                  prévue · {km(distance.actual_m)} réalisée
                </div>
                <div className="session-meta num">
                  Écart distance : {distanceDelta(distance.delta_m)}
                  {signedPercent(distance.delta_pct)}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <button className="ghost" type="button" onClick={() => void reload()} disabled={loading}>
        Actualiser le contrôle
      </button>
    </Card>
  );
}
