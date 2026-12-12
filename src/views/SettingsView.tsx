import { useEffect, useState } from "react";
import { api, type Settings } from "../api";
import { useResource } from "../hooks";

type Key = "hr_max" | "hr_rest" | "lthr" | "trimp_b" | "ftp_w";

const FIELDS: { key: Key; label: string; hint: string }[] = [
  { key: "hr_max", label: "Max HR (bpm)", hint: "From a test or your highest observed value, not from a formula." },
  { key: "hr_rest", label: "Resting HR (bpm)", hint: "Your reference resting heart rate." },
  { key: "lthr", label: "Threshold HR (bpm)", hint: "Used to normalise HR load: 60 min at threshold = 100." },
  { key: "trimp_b", label: "TRIMP coefficient", hint: "Literature values: 1.92 (men) or 1.67 (women). Your call." },
  { key: "ftp_w", label: "Trainer FTP (W)", hint: "Measured with the trainer's sensor. Does not apply to road rides (no sensor)." },
];

export default function SettingsView({ onUnauthorized, onLogout }: { onUnauthorized: () => void; onLogout: () => void }) {
  const { data } = useResource<Settings>("/settings", onUnauthorized);
  const [vals, setVals] = useState<Record<Key, string>>({ hr_max: "", hr_rest: "", lthr: "", trimp_b: "", ftp_w: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (data) {
      setVals(Object.fromEntries(FIELDS.map((f) => [f.key, data[f.key]?.toString() ?? ""])) as Record<Key, string>);
    }
  }, [data]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = Object.fromEntries(FIELDS.map((f) => [f.key, vals[f.key] === "" ? null : Number(vals[f.key].replace(",", "."))]));
    try {
      await api("/settings", { method: "PUT", body: JSON.stringify(body) });
      setMsg({ ok: true, text: "Settings saved." });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Error" });
    }
  };

  return (
    <>
      <h1>Settings</h1>
      <p className="muted" style={{ marginTop: "0.5rem" }}>
        No default values: as long as a setting is missing, the loads that depend on it stay uncomputable.
      </p>
      <form className="panel section" onSubmit={save}>
        {FIELDS.map((f) => (
          <label key={f.key}>
            {f.label}
            <input inputMode="decimal" value={vals[f.key]} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
            <span className="hint">{f.hint}</span>
          </label>
        ))}
        {msg && <p className={msg.ok ? "muted" : "error"}>{msg.text}</p>}
        <button type="submit">Save</button>
      </form>
      <button className="ghost section" onClick={onLogout}>Sign out</button>
    </>
  );
}
