import { useState } from "react";
import { api, type Wellness } from "../api";
import { dayLabel, todayIso } from "../format";
import { useResource } from "../hooks";

const num = (v: string) => (v === "" ? null : Number(v.replace(",", ".")));

export default function Morning({ onUnauthorized }: { onUnauthorized: () => void }) {
  const { data, reload } = useResource<Wellness[]>("/wellness?days=14", onUnauthorized);
  const [day, setDay] = useState(todayIso());
  const [f, setF] = useState({ resting_hr: "", hrv_ms: "", sleep_hours: "", body_battery: "", notes: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.value });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api(`/wellness/${day}`, {
        method: "PUT",
        body: JSON.stringify({
          resting_hr: num(f.resting_hr),
          hrv_ms: num(f.hrv_ms),
          sleep_hours: num(f.sleep_hours),
          body_battery: num(f.body_battery),
          notes: f.notes || null,
        }),
      });
      setMsg({ ok: true, text: `Enregistré pour le ${dayLabel(day)}.` });
      await reload();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Erreur" });
    }
  };

  return (
    <>
      <h1>Saisie du matin</h1>
      <form className="panel section" onSubmit={save}>
        <label>
          Date
          <input type="date" value={day} max={todayIso()} onChange={(e) => setDay(e.target.value)} required />
        </label>
        <div className="row">
          <label>
            FC repos (bpm)
            <input inputMode="decimal" value={f.resting_hr} onChange={set("resting_hr")} />
          </label>
          <label>
            VFC (ms)
            <input inputMode="decimal" value={f.hrv_ms} onChange={set("hrv_ms")} />
          </label>
        </div>
        <div className="row">
          <label>
            Sommeil (h)
            <input inputMode="decimal" value={f.sleep_hours} onChange={set("sleep_hours")} />
          </label>
          <label>
            Body Battery
            <input inputMode="numeric" value={f.body_battery} onChange={set("body_battery")} />
          </label>
        </div>
        <label>
          Ressenti, douleurs, stress
          <textarea value={f.notes} onChange={set("notes")} />
        </label>
        {msg && <p className={msg.ok ? "muted" : "error"}>{msg.text}</p>}
        <button type="submit">Enregistrer</button>
      </form>

      <section className="section">
        <h2>14 derniers jours</h2>
        <ul className="list">
          {data?.map((w) => (
            <li key={w.day} className="session other num">
              <b>{dayLabel(w.day)}</b>
              <div className="session-meta">
                {[
                  w.resting_hr != null && `FC repos ${w.resting_hr}`,
                  w.hrv_ms != null && `VFC ${w.hrv_ms}`,
                  w.sleep_hours != null && `sommeil ${w.sleep_hours} h`,
                  w.body_battery != null && `BB ${w.body_battery}`,
                ]
                  .filter(Boolean)
                  .join(" · ") || "aucune valeur"}
              </div>
            </li>
          ))}
        </ul>
        {data?.length === 0 && <p className="muted">Aucune saisie.</p>}
      </section>
    </>
  );
}
