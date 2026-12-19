import { useState } from "react";
import { api, type Wellness } from "../api";
import Card from "../components/Card";
import { dayLabel, todayIso } from "../format";
import { useResource } from "../hooks";
import { MANUAL } from "../theme";

const num = (v: string) => (v === "" ? null : Number(v.replace(",", ".")));

/** Morning check-in: returns two cards (form + last 14 days) to be placed in a screen grid. */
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
      setMsg({ ok: true, text: `Saved for ${dayLabel(day)}.` });
      await reload();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Error" });
    }
  };

  return (
    <>
      <Card title="Morning check-in" cols={2} tag="Log" source={MANUAL}>
        <form onSubmit={save}>
          <label>
            Date
            <input type="date" value={day} max={todayIso()} onChange={(e) => setDay(e.target.value)} required />
          </label>
          <div className="row">
            <label>
              Resting HR (bpm)
              <input inputMode="decimal" value={f.resting_hr} onChange={set("resting_hr")} />
            </label>
            <label>
              HRV (ms)
              <input inputMode="decimal" value={f.hrv_ms} onChange={set("hrv_ms")} />
            </label>
          </div>
          <div className="row">
            <label>
              Sleep (h)
              <input inputMode="decimal" value={f.sleep_hours} onChange={set("sleep_hours")} />
            </label>
            <label>
              Body Battery
              <input inputMode="numeric" value={f.body_battery} onChange={set("body_battery")} />
            </label>
          </div>
          <label>
            How you feel, pain, stress
            <textarea value={f.notes} onChange={set("notes")} />
          </label>
          {msg && <p className={msg.ok ? "muted" : "error"}>{msg.text}</p>}
          <button type="submit">Save</button>
        </form>
      </Card>

      <Card title="Last 14 days" cols={2} tag={data ? `${data.length} entries` : undefined} source={MANUAL}>
        <ul className="list">
          {data?.map((w) => (
            <li key={w.day} className="session other num">
              <b>{dayLabel(w.day)}</b>
              <div className="session-meta">
                {[
                  w.resting_hr != null && `resting HR ${w.resting_hr}`,
                  w.hrv_ms != null && `HRV ${w.hrv_ms}`,
                  w.sleep_hours != null && `sleep ${w.sleep_hours} h`,
                  w.body_battery != null && `BB ${w.body_battery}`,
                ]
                  .filter(Boolean)
                  .join(" · ") || "no values"}
              </div>
            </li>
          ))}
        </ul>
        {data?.length === 0 && <p className="muted">No entries.</p>}
      </Card>
    </>
  );
}
