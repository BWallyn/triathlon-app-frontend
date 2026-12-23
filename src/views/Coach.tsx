import { useState } from "react";
import { api } from "../api";
import Card from "../components/Card";
import Head from "../components/Head";
import { todayIso } from "../format";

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
      const yesterday = new Date(`${todayIso()}T00:00:00`);
      yesterday.setDate(yesterday.getDate() - 1);
      const endDate = [yesterday.getFullYear(), String(yesterday.getMonth() + 1).padStart(2, "0"), String(yesterday.getDate()).padStart(2, "0")].join("-");
      const path = days === "previous"
        ? `/summary/coach?days=1&end_date=${encodeURIComponent(endDate)}`
        : `/summary/coach?days=${days}`;
      const r = await api<{ text: string }>(path);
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
      <Head first="Coach summary." second="Generate, copy, paste." facts={["Paste it into the Triathlon coach project conversation"]} />
      <div className="grid">
        <Card title="Generate" cols={text ? 1 : 4} tag={days === "previous" ? "Previous day" : `${days} days`} source="Tri Coach API">
          <div className="row">
            <label>
              Window
              <select value={days} onChange={(e) => setDays(e.target.value)}>
                <option value="previous">Previous day</option>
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
          {text && (
            <button style={{ width: "100%" }} onClick={copy}>
              {copied ? "Copied" : "Copy summary"}
            </button>
          )}
        </Card>
        {text && (
          <Card title="Summary" cols={3} tag="Text" source="Garmin · Manual entry · Derived in part from Garmin device data">
            <pre className="summary">{text}</pre>
          </Card>
        )}
      </div>
    </>
  );
}
