import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Pmc, Sport, WeekRow } from "../api";
import { SPORT_LABEL, hm } from "../format";
import { useResource } from "../hooks";

const SPORTS: Sport[] = ["swim", "bike", "run"];
const COLOR: Record<string, string> = { swim: "var(--swim)", bike: "var(--bike)", run: "var(--run)" };

export default function Dashboard({ onUnauthorized, goSettings }: { onUnauthorized: () => void; goSettings: () => void }) {
  const weekly = useResource<WeekRow[]>("/metrics/weekly?weeks=12", onUnauthorized);
  const pmc = useResource<Pmc>("/metrics/pmc?days=120", onUnauthorized);

  const current = weekly.data?.[weekly.data.length - 1];
  const total = current?.total_seconds ?? 0;
  const missingHr = pmc.data?.missing.hr ?? [];
  const missingPower = pmc.data?.missing.power ?? [];
  const last = pmc.data?.series[pmc.data.series.length - 1];

  const bars = (weekly.data ?? []).map((w) => ({
    label: new Date(w.week_start).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }),
    swim: +((w.sports.swim?.seconds ?? 0) / 3600).toFixed(2),
    bike: +((w.sports.bike?.seconds ?? 0) / 3600).toFixed(2),
    run: +((w.sports.run?.seconds ?? 0) / 3600).toFixed(2),
  }));

  return (
    <>
      <h1>Cette semaine</h1>
      {weekly.error && <p className="error">{weekly.error}</p>}
      <div className="panel section">
        <div className="hero-total num">
          {hm(total)}
          <small>d'entraînement</small>
        </div>
        <div className="splitbar" role="img" aria-label="Répartition du temps par discipline">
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

      {(missingHr.length > 0 || missingPower.length > 0) && (
        <div className="notice">
          Charge non calculable pour certaines séances : réglages manquants.
          <br />
          <button className="ghost" onClick={goSettings}>Compléter les réglages</button>
        </div>
      )}

      <section className="section">
        <h2>Volume sur 12 semaines (heures)</h2>
        <div className="panel">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={bars} margin={{ left: -20, right: 4, top: 4 }}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted)" }} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} />
              <Tooltip formatter={(v: number, n: string) => [`${v} h`, SPORT_LABEL[n as Sport]]} />
              {SPORTS.map((s) => (
                <Bar key={s} dataKey={s} stackId="v" fill={COLOR[s]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="section">
        <h2>Forme (charge estimée)</h2>
        <div className="panel">
          {pmc.data && pmc.data.series.length > 0 && last ? (
            <>
              <p className="num">
                CTL <b>{last.ctl}</b> · ATL <b>{last.atl}</b> · TSB <b>{last.tsb}</b>
              </p>
              {last.warmup && (
                <p className="muted">
                  Historique de moins de 42 jours : le CTL est sous-estimé tant que tu n'as pas importé plus de séances.
                </p>
              )}
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={pmc.data.series} margin={{ left: -20, right: 4, top: 4 }}>
                  <CartesianGrid stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="day" tickFormatter={(d: string) => d.slice(5)} tick={{ fontSize: 11, fill: "var(--muted)" }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} />
                  <Tooltip />
                  <Legend />
                  <ReferenceLine y={0} stroke="var(--muted)" />
                  <Line type="monotone" dataKey="ctl" name="CTL" stroke="var(--swim)" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="atl" name="ATL" stroke="var(--run)" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="tsb" name="TSB" stroke="var(--ink)" dot={false} strokeDasharray="4 3" />
                </LineChart>
              </ResponsiveContainer>
              {pmc.data.skipped_activities > 0 && (
                <p className="muted">{pmc.data.skipped_activities} séance(s) exclues faute de réglages.</p>
              )}
            </>
          ) : (
            <p className="muted">Aucune charge calculée. Importe des fichiers .FIT dans l'onglet Séances, puis renseigne tes réglages.</p>
          )}
        </div>
      </section>
    </>
  );
}
