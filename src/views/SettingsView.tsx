
import { useEffect, useState } from "react";
import { api, type Settings, type Activity } from "../api";
import Card from "../components/Card";
import Head from "../components/Head";
import { useResource } from "../hooks";
import GarminSync from "../components/GarminSync";
import WithingsSync from "../components/WithingsSync";
import { ImportCard } from "./Sessions";
import TrainingTests from "../components/TrainingTests";

type Key = "hr_max" | "hr_rest" | "lthr" | "trimp_b" | "ftp_w";

const FIELDS: { key: Key; label: string; hint: string }[] = [
  {
    key: "hr_max",
    label: "Max HR (bpm)",
    hint: "From a test or your highest observed value, not from a formula.",
  },
  {
    key: "hr_rest",
    label: "Resting HR (bpm)",
    hint: "Your reference resting heart rate.",
  },
  {
    key: "lthr",
    label: "Threshold HR (bpm)",
    hint: "Used to normalise HR load: 60 min at threshold = 100.",
  },
  {
    key: "trimp_b",
    label: "TRIMP coefficient",
    hint: "Literature values: 1.92 (men) or 1.67 (women). Your call.",
  },
  {
    key: "ftp_w",
    label: "Trainer FTP (W)",
    hint: "Measured with the trainer's sensor. Does not apply to road rides (no sensor).",
  },
];

export default function SettingsView({
  onUnauthorized,
  onLogout,
}: {
  onUnauthorized: () => void;
  onLogout: () => void;
}) {
  const { data } = useResource<Settings>("/settings", onUnauthorized);
  const [vals, setVals] = useState<Record<Key, string>>({
    hr_max: "",
    hr_rest: "",
    lthr: "",
    trimp_b: "",
    ftp_w: "",
  });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (data) {
      setVals(
        Object.fromEntries(
          FIELDS.map((field) => [
            field.key,
            data[field.key]?.toString() ?? "",
          ]),
        ) as Record<Key, string>,
      );
    }
  }, [data]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();

    const body = Object.fromEntries(
      FIELDS.map((field) => [
        field.key,
        vals[field.key] === ""
          ? null
          : Number(vals[field.key].replace(",", ".")),
      ]),
    );

    try {
      await api("/settings", {
        method: "PUT",
        body: JSON.stringify(body),
      });
      setMsg({ ok: true, text: "Settings saved." });
    } catch (err) {
      setMsg({
        ok: false,
        text: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const missing =
    (data?.missing.hr.length ?? 0) +
    (data?.missing.power.length ?? 0);

  const activities = useResource<Activity[]>(
    "/activities?limit=60",
    onUnauthorized,
  );

  return (
    <>
      <Head
        first="Settings."
        second="No default values."
        facts={[
          missing > 0
            ? `${missing} setting${missing > 1 ? "s" : ""} missing`
            : data && "All settings filled in",
          "Loads that depend on a missing setting stay uncomputable",
        ]}
      />

      <div className="grid">
        <Card
          title="Athlete settings"
          cols={2}
          tag={missing > 0 ? "Incomplete" : undefined}
          tone={missing > 0 ? "warn" : undefined}
          source="Tri Coach API"
        >
          <form onSubmit={save}>
            {FIELDS.map((field) => (
              <label key={field.key}>
                {field.label}
                <input
                  inputMode="decimal"
                  value={vals[field.key]}
                  onChange={(event) =>
                    setVals({
                      ...vals,
                      [field.key]: event.target.value,
                    })
                  }
                />
                <span className="hint">{field.hint}</span>
              </label>
            ))}

            {msg && (
              <p className={msg.ok ? "muted" : "error"}>
                {msg.text}
              </p>
            )}

            <button type="submit">Save</button>
          </form>
        </Card>

        <TrainingTests onUnauthorized={onUnauthorized} />

        <GarminSync onUnauthorized={onUnauthorized} />

        <ImportCard
          reload={activities.reload}
          onUnauthorized={onUnauthorized}
        />

        <WithingsSync onUnauthorized={onUnauthorized} />

        <Card title="Account" cols={2} source="This browser">
          <p className="muted">
            The access token is stored in this browser.
          </p>
          <button className="ghost" onClick={onLogout}>
            Sign out
          </button>
        </Card>
      </div>
    </>
  );
}
