import { useRef, useState } from "react";
import { ApiError, api, type Activity } from "../api";
import { SPORT_LABEL, dayLabel, hm, km } from "../format";
import { useResource } from "../hooks";

const METHOD: Record<Activity["load_method"], string> = {
  tss_power: "TSS puissance",
  hr: "charge FC",
  missing: "non calculable",
};

function SessionRow({ a, onSaved }: { a: Activity; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [rpe, setRpe] = useState(a.rpe?.toString() ?? "");
  const [notes, setNotes] = useState(a.notes ?? "");
  const [err, setErr] = useState<string | null>(null);

  const save = async () => {
    try {
      await api(`/activities/${a.id}`, {
        method: "PATCH",
        body: JSON.stringify({ rpe: rpe ? Number(rpe) : null, notes: notes || null }),
      });
      setErr(null);
      setOpen(false);
      onSaved();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Erreur");
    }
  };

  const details = [
    km(a.distance_m),
    a.avg_hr ? `FC ${Math.round(a.avg_hr)}` : null,
    a.avg_power ? `${Math.round(a.avg_power)} W` : null,
    a.decoupling_pct != null ? `découplage ${a.decoupling_pct > 0 ? "+" : ""}${a.decoupling_pct.toFixed(1)} %` : null,
    a.rpe ? `RPE ${a.rpe}` : null,
  ].filter(Boolean);

  return (
    <li className={`session ${a.sport}`}>
      <button className="session-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>
          {SPORT_LABEL[a.sport]}
          {a.indoor ? " · intérieur" : ""}
        </span>
        <span className="num">{hm(a.duration_s)}</span>
      </button>
      <div className="session-meta num">
        {dayLabel(a.start_time)} — {details.join(" · ") || "pas de détail"}
      </div>
      <div className="session-meta num">
        {a.load != null ? `Charge estimée ${a.load} (${METHOD[a.load_method]})` : "Charge non calculable : réglages manquants"}
      </div>
      {open && (
        <div className="session-edit">
          <label>
            RPE (1–10)
            <select value={rpe} onChange={(e) => setRpe(e.target.value)}>
              <option value="">Non renseigné</option>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Notes
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          {err && <p className="error">{err}</p>}
          <button onClick={save}>Enregistrer</button>
        </div>
      )}
    </li>
  );
}

export default function Sessions({ onUnauthorized }: { onUnauthorized: () => void }) {
  const { data, error, reload } = useResource<Activity[]>("/activities?limit=60", onUnauthorized);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<string[]>([]);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const form = new FormData();
    Array.from(files).forEach((f) => form.append("files", f));
    try {
      const res = await api<{ results: { file: string; status: string; added?: number; duplicates?: number; detail?: string }[] }>(
        "/activities/upload",
        { method: "POST", body: form },
      );
      setReport(
        res.results.map((r) =>
          r.status === "ok" ? `${r.file} : ${r.added} importée(s), ${r.duplicates} déjà présente(s)` : `${r.file} : ${r.detail}`,
        ),
      );
      await reload();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onUnauthorized();
      setReport([e instanceof Error ? e.message : "Erreur d'import"]);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <>
      <h1>Séances</h1>
      <div className="panel section">
        <h2>Importer des fichiers .FIT</h2>
        <p className="muted">Exporte l'original depuis Garmin Connect (menu de l'activité → Exporter l'original). Les doublons sont ignorés.</p>
        <input ref={input} type="file" accept=".fit" multiple hidden onChange={(e) => upload(e.target.files)} />
        <button onClick={() => input.current?.click()} disabled={busy}>
          {busy ? "Import en cours…" : "Choisir des fichiers"}
        </button>
        {report.map((r) => (
          <p key={r} className="muted num" style={{ marginTop: "0.5rem" }}>{r}</p>
        ))}
      </div>

      <section className="section">
        {error && <p className="error">{error}</p>}
        {data && data.length === 0 && <p className="muted">Aucune séance importée.</p>}
        <ul className="list">
          {data?.map((a) => (
            <SessionRow key={a.id} a={a} onSaved={reload} />
          ))}
        </ul>
      </section>
    </>
  );
}
