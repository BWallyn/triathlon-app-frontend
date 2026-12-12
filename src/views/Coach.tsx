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
      setErr(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setErr("Copy failed: select the text manually.");
    }
  };

  return (
    <>
      <h1>Coach summary</h1>
      <p className="muted" style={{ marginTop: "0.5rem" }}>
        Generate the summary, copy it, then paste it into the Triathlon coach project conversation.
      </p>
      <div className="panel section">
        <div className="row">
          <label>
            Window
            <select value={days} onChange={(e) => setDays(e.target.value)}>
              <option value="7">7 days</option>
              <option value="14">14 days</option>
              <option value="28">28 days</option>
            </select>
          </label>
          <button onClick={generate} disabled={busy} style={{ marginBottom: "0.85rem" }}>
            {busy ? "Generating…" : "Generate"}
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
            {copied ? "Copied" : "Copy summary"}
          </button>
        </section>
      )}
    </>
  );
}
