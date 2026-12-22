import { useState } from "react";
import { ApiError, api } from "../api";
import { useResource } from "../hooks";
import Card, { type Tone } from "./Card";

interface Status {
  configured: boolean;
  connected: boolean;
  last_sync_at: string | null;
  last_added: number | null;
  last_error: string | null;
  total: number;
}

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Settings card: Withings connection, last sync, and a button to force a sync now. */
export default function WithingsSync({ onUnauthorized }: { onUnauthorized: () => void }) {
  const status = useResource<Status>("/withings/status", onUnauthorized);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const s = status.data;

  const fail = (e: unknown) => {
    if (e instanceof ApiError && e.status === 401) onUnauthorized();
    setMsg({ ok: false, text: e instanceof Error ? e.message : "Error" });
  };

  const sync = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ added: number }>("/withings/sync", { method: "POST" });
      setMsg({ ok: true, text: `Sync finished: ${r.added} new weigh-ins.` });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
      await status.reload();
    }
  };

  const connect = async () => {
    const tab = window.open("", "_blank"); // opened before the request so it is not blocked
    try {
      const { url } = await api<{ url: string }>("/withings/authorize-url");
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch (e) {
      tab?.close();
      fail(e);
    }
  };

  const state: { text: string; tone?: Tone } | undefined = !s
    ? undefined
    : !s.configured
      ? { text: "Not configured", tone: "warn" }
      : !s.connected
        ? { text: "Not connected", tone: "warn" }
        : s.last_error
          ? { text: "Failed", tone: "bad" }
          : s.last_sync_at
            ? { text: "Up to date", tone: "ok" }
            : { text: "Never synced" };

  return (
    <Card title="Withings sync" cols={2} tag={state?.text} tone={state?.tone} source="Withings">
      {status.error && <p className="error">{status.error}</p>}
      {s && !s.configured && <p className="muted">WITHINGS_* variables are not set on the backend.</p>}
      {s?.last_sync_at && (
        <p className="muted num">
          Last sync {when(s.last_sync_at)} · {s.last_added} new · {s.total} weigh-ins stored
        </p>
      )}
      {s?.last_error && <p className="error">{s.last_error}</p>}
      {msg && <p className={msg.ok ? "muted" : "error"}>{msg.text}</p>}
      <p className="muted">Automatic sync runs once a day.</p>
      <div className="row">
        <button onClick={sync} disabled={busy || !s?.configured || !s.connected}>
          {busy ? "Syncing…" : "Sync Withings now"}
        </button>
        <button className="ghost" onClick={connect} disabled={!s?.configured}>
          {s?.connected ? "Reconnect" : "Connect Withings"}
        </button>
      </div>
    </Card>
  );
}
