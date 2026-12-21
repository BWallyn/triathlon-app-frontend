import { useState } from "react";
import { ApiError, api, type GarminStatus, type SyncLog } from "../api";
import { useResource } from "../hooks";
import { GARMIN } from "../theme";
import Card, { type Tone } from "./Card";

type State = { text: string; tone?: Tone };

const LABEL: Record<SyncLog["status"], State> = {
  running: { text: "Running", tone: "warn" },
  ok: { text: "Up to date", tone: "ok" },
  partial: { text: "Partial", tone: "warn" },
  error: { text: "Failed", tone: "bad" },
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const summary = (l: SyncLog) =>
  `${l.activities_added} new activities (${l.activities_linked} linked), ${l.sleep_days} nights, ${l.metric_days} days of metrics`;

/** Settings card: last Garmin sync, key expiry reminder, and a button to force a sync now. */
export default function GarminSync({ onUnauthorized }: { onUnauthorized: () => void }) {
  const status = useResource<GarminStatus>("/garmin/status", onUnauthorized);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const sync = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<SyncLog>("/garmin/sync", { method: "POST" });
      setMsg({ ok: r.status !== "error", text: `Sync finished: ${summary(r)}.` });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onUnauthorized();
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Error" });
    } finally {
      setBusy(false);
      await status.reload();
    }
  };

  const s = status.data;
  const last = s?.last_sync ?? null;
  const state: State | undefined = !s
    ? undefined
    : !s.configured
      ? { text: "Not configured", tone: "warn" }
      : s.running
        ? LABEL.running
        : last
          ? LABEL[last.status]
          : { text: "Never synced" };

  return (
    <Card title="Garmin sync" cols={2} tag={state?.text} tone={state?.tone} source={GARMIN}>
      {status.error && <p className="error">{status.error}</p>}
      {s && !s.configured && <p className="muted">GARMIN_PERSONAL_API_KEY is not set on the backend.</p>}
      {last && (
        <p className="muted num">
          Last sync {when(last.finished_at ?? last.started_at)} ({last.trigger}) · {summary(last)}
        </p>
      )}
      {last?.error && <p className="error">{last.error}</p>}
      {s?.key_days_left != null && (
        <p className={s.key_days_left < 30 ? "error" : "muted"}>
          {s.key_days_left < 0 ? "Garmin key has expired." : `Garmin key expires in ${s.key_days_left} days.`}
        </p>
      )}
      {msg && <p className={msg.ok ? "muted" : "error"}>{msg.text}</p>}
      <p className="muted">Automatic sync runs once a day. New data shows up when you open a screen.</p>
      <button onClick={sync} disabled={busy || !s || !s.configured || s.running}>
        {busy ? "Syncing…" : "Sync Garmin now"}
      </button>
    </Card>
  );
}
