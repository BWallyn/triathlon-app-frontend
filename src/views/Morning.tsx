import { useEffect, useState } from "react";
import { api, type Wellness } from "../api";
import Card from "../components/Card";
import { dayLabel, todayIso } from "../format";
import { addDays } from "../health";
import { MANUAL } from "../theme";

const num = (v: string) => (v === "" ? null : Number(v.replace(",", ".")));
const str = (v: number | string | null | undefined) => (v == null ? "" : String(v));

const EMPTY = { resting_hr: "", hrv_ms: "", sleep_hours: "", body_battery: "", motivation: "", soreness: "", sleep_quality: "", fatigue: "", stress: "", notes: "" };
type Form = typeof EMPTY;
type ScoreKey = "motivation" | "soreness" | "sleep_quality" | "fatigue" | "stress";

const SCORES: { key: ScoreKey; label: string; hint: string }[] = [
  { key: "motivation", label: "Motivation (1–5)", hint: "5 = very motivated" },
  { key: "soreness", label: "Muscle soreness (1–5)", hint: "5 = very sore" },
  { key: "sleep_quality", label: "Perceived sleep quality (1–5)", hint: "5 = excellent" },
  { key: "fatigue", label: "Fatigue (1–5)", hint: "5 = very fatigued" },
  { key: "stress", label: "Stress (1–5)", hint: "5 = very stressed" },
];

/** Morning check-in: returns two cards (form + last 14 days) to be placed in a screen grid. */
export default function Morning({ data, onSaved }: { data: Wellness[] | null; onSaved: () => Promise<void> }) {
  const [day, setDay] = useState(todayIso());
  const [f, setF] = useState<Form>(EMPTY);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Show what is already saved for the chosen day, so saving never wipes fields by accident.
  useEffect(() => {
    const w = data?.find((r) => r.day === day);
    setF({
      resting_hr: str(w?.resting_hr),
      hrv_ms: str(w?.hrv_ms),
      sleep_hours: str(w?.sleep_hours),
      body_battery: str(w?.body_battery),
      motivation: str(w?.motivation),
      soreness: str(w?.soreness),
      sleep_quality: str(w?.sleep_quality),
      fatigue: str(w?.fatigue),
      stress: str(w?.stress),
      notes: w?.notes ?? "",
    });
  }, [day, data]);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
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
          motivation: num(f.motivation),
          soreness: num(f.soreness),
          sleep_quality: num(f.sleep_quality),
          fatigue: num(f.fatigue),
          stress: num(f.stress),
          notes: f.notes || null,
        }),
      });
      setMsg({ ok: true, text: `Saved for ${dayLabel(day)}.` });
      await onSaved();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Error" });
    }
  };

  const since = addDays(todayIso(), -13);
  const recent = (data ?? []).filter((w) => w.day >= since);

  return (
    <>
      <Card title="Morning check-in" cols={2} tag="Log" source={MANUAL} className="morning-checkin">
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
          <div className="row">
            {SCORES.map((s) => (
              <label key={s.key}>
                {s.label}
                <select value={f[s.key]} onChange={set(s.key)}>
                  <option value="">Not set</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
                <span className="hint">{s.hint}</span>
              </label>
            ))}
          </div>
          <label>
            How you feel, pain, stress
            <textarea value={f.notes} onChange={set("notes")} />
          </label>
          {msg && <p className={msg.ok ? "muted" : "error"}>{msg.text}</p>}
          <button type="submit">Save</button>
        </form>
      </Card>

      <Card title="Last 14 days" cols={2} tag={data ? `${recent.length} entries` : undefined} source={MANUAL}>
        <ul className="list">
          {recent.map((w) => (
            <li key={w.day} className="session other num">
              <b>{dayLabel(w.day)}</b>
              <div className="session-meta">
                {[
                  w.resting_hr != null && `resting HR ${w.resting_hr}`,
                  w.hrv_ms != null && `HRV ${w.hrv_ms}`,
                  w.sleep_hours != null && `sleep ${w.sleep_hours} h`,
                  w.body_battery != null && `BB ${w.body_battery}`,
                  w.motivation != null && `motivation ${w.motivation}/5`,
                  w.soreness != null && `soreness ${w.soreness}/5`,
                  w.sleep_quality != null && `sleep quality ${w.sleep_quality}/5`,
                ]
                  .filter(Boolean)
                  .join(" · ") || "no values"}
              </div>
            </li>
          ))}
        </ul>
        {data && recent.length === 0 && <p className="muted">No entries.</p>}
      </Card>
    </>
  );
}