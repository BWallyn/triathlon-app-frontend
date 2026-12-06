import { useState } from "react";
import { api } from "../api";

export default function Coach({ onUnauthorized: _ }: { onUnauthorized: () => void }) {
  const [days, setDays] = useState("14");
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const generate = async () => {
    setBusy(true);
    setCopied(false);
    try {
      const r = await api<{ text: string }>(`/summary/coach?days=${days}`);
      setText(r.text);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setErr("Copie impossible : sélectionne le texte manuellement.");
    }
  };

  return (
    <>
      <h1>Résumé pour le coach</h1>
      <p className="muted" style={{ marginTop: "0.5rem" }}>
        Génère le résumé, copie-le, puis colle-le dans la conversation du projet Coach triathlon.
      </p>
      <div className="panel section">
        <div className="row">
          <label>
            Fenêtre
            <select value={days} onChange={(e) => setDays(e.target.value)}>
              <option value="7">7 jours</option>
              <option value="14">14 jours</option>
              <option value="28">28 jours</option>
            </select>
          </label>
          <button onClick={generate} disabled={busy} style={{ marginBottom: "0.85rem" }}>
            {busy ? "Génération…" : "Générer"}
          </button>
        </div>
        {err && <p className="error">{err}</p>}
      </div>
      {text && (
        <section className="section">
          <div className="panel">
            <pre className="summary">{text}</pre>
          </div>
          <button style={{ marginTop: "0.75rem", width: "100%" }} onClick={copy}>
            {copied ? "Copié" : "Copier le résumé"}
          </button>
        </section>
      )}
    </>
  );
}
