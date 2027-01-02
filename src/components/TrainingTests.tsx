
import { useCallback, useEffect, useState } from "react";
import {
  api,
  type PerformanceTest,
  type PerformanceTestType,
  type TrainingZone,
  type TrainingZoneSet,
} from "../api";
import Card from "./Card";

const TEST_OPTIONS: {
  value: PerformanceTestType;
  label: string;
  sport: string;
  protocol: string;
  fields: { key: string; label: string; unit: string }[];
}[] = [
  {
    value: "run_vma",
    label: "Running VMA",
    sport: "Run",
    protocol: "6-minute maximal test",
    fields: [{ key: "distance_m", label: "Distance covered", unit: "m" }],
  },
  {
    value: "run_lthr",
    label: "Running threshold HR",
    sport: "Run",
    protocol: "30-minute field test",
    fields: [{ key: "avg_hr_last_20", label: "Average HR during final 20 min", unit: "bpm" }],
  },
  {
    value: "bike_ftp",
    label: "Bike FTP",
    sport: "Bike",
    protocol: "20-minute maximal test",
    fields: [{ key: "avg_power_20min", label: "Average power", unit: "W" }],
  },
  {
    value: "swim_css",
    label: "Swimming CSS",
    sport: "Swim",
    protocol: "Maximal 400 m + 200 m",
    fields: [
      { key: "time_400_s", label: "400 m time", unit: "seconds" },
      { key: "time_200_s", label: "200 m time", unit: "seconds" },
    ],
  },
];

const TYPE_LABEL: Record<PerformanceTestType, string> = {
  run_vma: "Running VMA",
  run_lthr: "Running threshold HR",
  bike_ftp: "Bike FTP",
  swim_css: "Swimming CSS",
};

function formatValue(value: number | null, unit: string): string {
  if (value === null) return "Open";
  if (unit === "s/100m") {
    const seconds = Math.round(value);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} /100 m`;
  }
  if (unit === "km/h") return `${value.toFixed(1)} km/h`;
  if (unit === "bpm") return `${Math.round(value)} bpm`;
  if (unit === "W") return `${Math.round(value)} W`;
  return `${value.toFixed(1)} ${unit}`;
}

function formatRange(zone: TrainingZone): string {
  const lower = formatValue(zone.lower_bound, zone.unit);
  const upper = formatValue(zone.upper_bound, zone.unit);

  if (zone.unit === "s/100m") {
    if (zone.lower_bound === null) return `Faster than ${upper}`;
    if (zone.upper_bound === null) return `Slower than ${lower}`;
  } else {
    if (zone.lower_bound === null) return `Below ${upper}`;
    if (zone.upper_bound === null) return `Above ${lower}`;
  }

  return `${lower} – ${upper}`;
}

function localDate(): string {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

export default function TrainingTests({
  onUnauthorized,
}: {
  onUnauthorized: () => void;
}) {
  const [tests, setTests] = useState<PerformanceTest[]>([]);
  const [sets, setSets] = useState<TrainingZoneSet[]>([]);
  const [activeSets, setActiveSets] = useState<TrainingZoneSet[]>([]);
  const [testType, setTestType] = useState<PerformanceTestType>("run_vma");
  const [testDate, setTestDate] = useState(localDate());
  const [source, setSource] = useState<"coach" | "club" | "personal">("personal");
  const [rawValues, setRawValues] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [overrideTarget, setOverrideTarget] = useState<{
    setId: number;
    zone: TrainingZone;
  } | null>(null);
  const [overrideLower, setOverrideLower] = useState("");
  const [overrideUpper, setOverrideUpper] = useState("");
  const [overrideReason, setOverrideReason] = useState("");

  const selectedOption = TEST_OPTIONS.find((item) => item.value === testType)!;

  const reload = useCallback(async () => {
    try {
      const [testData, setData, activeData] = await Promise.all([
        api<PerformanceTest[]>("/performance-tests"),
        api<TrainingZoneSet[]>("/training-zones/sets"),
        api<TrainingZoneSet[]>("/training-zones/active"),
      ]);

      setTests(testData);
      setSets(setData);
      setActiveSets(activeData);
      setError(null);
    } catch (err) {
      if ((err as { status?: number }).status === 401) onUnauthorized();
      setError(err instanceof Error ? err.message : "Unable to load training tests.");
    }
  }, [onUnauthorized]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const runAction = async (
    action: () => Promise<unknown>,
    successMessage: string,
  ) => {
    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      await action();
      await reload();
      setMessage(successMessage);
    } catch (err) {
      if ((err as { status?: number }).status === 401) onUnauthorized();
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  };

  const createTest = async (event: React.FormEvent) => {
    event.preventDefault();

    const rawResults = Object.fromEntries(
      selectedOption.fields.map((field) => [
        field.key,
        Number(rawValues[field.key]),
      ]),
    );

    if (
      Object.values(rawResults).some(
        (value) => !Number.isFinite(value) || value <= 0,
      )
    ) {
      setError("Enter a valid positive value for every test result.");
      return;
    }

    await runAction(
      () =>
        api<PerformanceTest>("/performance-tests", {
          method: "POST",
          body: JSON.stringify({
            test_type: testType,
            protocol:
              testType === "run_vma"
                ? "6_min"
                : testType === "run_lthr"
                  ? "30_min"
                  : testType === "bike_ftp"
                    ? "20_min"
                    : "400_200",
            test_date: testDate,
            source,
            raw_results: rawResults,
            notes: notes.trim() || null,
          }),
        }),
      "Performance test saved. It still needs validation.",
    );

    setRawValues({});
    setNotes("");
  };

  const validateTest = (testId: number) =>
    runAction(
      () => api(`/performance-tests/${testId}/validate`, { method: "POST" }),
      "Test validated.",
    );

  const generateZones = (testId: number) =>
    runAction(
      () =>
        api(`/training-zones/sets?test_id=${testId}`, {
          method: "POST",
        }),
      "Zone set generated. Activate it when ready.",
    );

  const activateSet = (setId: number) =>
    runAction(
      () => api(`/training-zones/sets/${setId}/activate`, { method: "POST" }),
      "Training zones activated.",
    );

  const openOverride = (setId: number, zone: TrainingZone) => {
    setOverrideTarget({ setId, zone });
    setOverrideLower(zone.lower_bound?.toString() ?? "");
    setOverrideUpper(zone.upper_bound?.toString() ?? "");
    setOverrideReason(zone.override_reason ?? "");
  };

  const saveOverride = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!overrideTarget) return;

    const lower = overrideLower.trim() === "" ? null : Number(overrideLower);
    const upper = overrideUpper.trim() === "" ? null : Number(overrideUpper);

    if (
      (lower !== null && !Number.isFinite(lower)) ||
      (upper !== null && !Number.isFinite(upper)) ||
      (lower !== null && upper !== null && lower > upper)
    ) {
      setError("Enter valid zone boundaries. The lower value cannot exceed the upper value.");
      return;
    }

    await runAction(
      () =>
        api(
          `/training-zones/sets/${overrideTarget.setId}/zones/${overrideTarget.zone.code}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              lower_bound: lower,
              upper_bound: upper,
              reason: overrideReason.trim(),
            }),
          },
        ),
      "Manual zone adjustment saved.",
    );

    setOverrideTarget(null);
  };

  const setForTest = (testId: number) =>
    sets.find((item) => item.test_id === testId);

  return (
    <div className="grid">
      <Card
        title="Performance tests"
        cols={2}
        source="Training reference history"
      >
        <form onSubmit={createTest}>
          <label>
            Test type
            <select
              value={testType}
              onChange={(event) => {
                setTestType(event.target.value as PerformanceTestType);
                setRawValues({});
              }}
            >
              {TEST_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <p className="hint">
            {selectedOption.sport} · {selectedOption.protocol}
          </p>

          <label>
            Test date
            <input
              type="date"
              value={testDate}
              onChange={(event) => setTestDate(event.target.value)}
              required
            />
          </label>

          <label>
            Test source
            <select
              value={source}
              onChange={(event) =>
                setSource(event.target.value as typeof source)
              }
            >
              <option value="personal">Personal</option>
              <option value="coach">Coach</option>
              <option value="club">Club</option>
            </select>
          </label>

          {selectedOption.fields.map((field) => (
            <label key={field.key}>
              {field.label} ({field.unit})
              <input
                type="number"
                min="0.01"
                step="any"
                required
                value={rawValues[field.key] ?? ""}
                onChange={(event) =>
                  setRawValues((current) => ({
                    ...current,
                    [field.key]: event.target.value,
                  }))
                }
              />
            </label>
          ))}

          <label>
            Notes
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={2}
              maxLength={2000}
            />
          </label>

          <button type="submit" disabled={busy}>
            Save test
          </button>
        </form>
      </Card>

      <Card
        title="Active training zones"
        cols={2}
        tag={`${activeSets.length} active`}
        source="Validated performance tests"
      >
        {activeSets.length === 0 && (
          <p className="muted">
            No active zones yet. Validate a test, generate its zones and activate the set.
          </p>
        )}

        {activeSets.map((zoneSet) => (
          <section className="session" key={zoneSet.id}>
            <h4>{TYPE_LABEL[zoneSet.test_type]}</h4>
            <p className="muted">
              Reference: {formatValue(zoneSet.reference_value, zoneSet.reference_unit)}
              {" · "}
              Method: {zoneSet.calculation_method}
            </p>
            <ul className="list">
              {zoneSet.zones.map((zone) => (
                <li key={zone.id}>
                  <b>{zone.code}</b> · {zone.name}
                  <div className="session-meta num">{formatRange(zone)}</div>
                  <div className="session-meta">
                    {zone.origin === "manual" ? "Manual adjustment" : "Calculated"}
                    {zone.override_reason ? ` · ${zone.override_reason}` : ""}
                  </div>
                  <button
                    className="ghost"
                    type="button"
                    disabled={busy}
                    onClick={() => openOverride(zoneSet.id, zone)}
                  >
                    Adjust zone
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Card>

      <Card
        title="Performance test history"
        cols={2}
        tag={`${tests.length} tests`}
        source="Performance tests API"
      >
        {tests.length === 0 && (
          <p className="muted">No performance tests recorded yet.</p>
        )}

        <ul className="list">
          {tests.map((test) => {
            const zoneSet = setForTest(test.id);

            return (
              <li className="session" key={test.id}>
                <b>{TYPE_LABEL[test.test_type]}</b>
                <div className="session-meta">
                  {test.test_date} · {test.source}
                </div>
                <div className="session-meta num">
                  {formatValue(test.reference_value, test.reference_unit)}
                </div>
                <div className="session-meta">
                  {test.is_validated ? "Validated" : "Awaiting validation"}
                </div>
                {test.notes && <p className="muted">{test.notes}</p>}

                {!test.is_validated && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void validateTest(test.id)}
                  >
                    Validate test
                  </button>
                )}

                {test.is_validated && !zoneSet && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void generateZones(test.id)}
                  >
                    Generate zones
                  </button>
                )}

                {zoneSet && (
                  <p className="session-meta">
                    Zone set #{zoneSet.id}
                    {" · "}
                    {zoneSet.is_active ? "Active" : "Inactive"}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      <Card
        title="Zone set history"
        cols={2}
        tag={`${sets.length} versions`}
        source="Versioned training zones"
      >
        {sets.length === 0 && (
          <p className="muted">No zone sets generated yet.</p>
        )}

        {sets.map((zoneSet) => (
          <section className="session" key={zoneSet.id}>
            <b>{TYPE_LABEL[zoneSet.test_type]}</b>
            <div className="session-meta">
              Test #{zoneSet.test_id} · {zoneSet.created_at.slice(0, 10)}
            </div>
            <div className="session-meta num">
              {formatValue(zoneSet.reference_value, zoneSet.reference_unit)}
              {" · "}
              Version {zoneSet.calculation_version}
            </div>
            <p className="muted">{zoneSet.calculation_method}</p>
            {zoneSet.is_active ? (
              <span className="tag ok">Active</span>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void activateSet(zoneSet.id)}
              >
                Activate this set
              </button>
            )}
          </section>
        ))}
      </Card>

      {error && <p className="error">{error}</p>}
      {message && <p className="muted">{message}</p>}

      {overrideTarget && (
        <Card title={`Adjust ${overrideTarget.zone.code}`} source="Manual zone override">
          <form onSubmit={saveOverride}>
            <p className="muted">
              Original calculated boundaries:{" "}
              {formatRange({
                ...overrideTarget.zone,
                lower_bound: overrideTarget.zone.calculated_lower_bound,
                upper_bound: overrideTarget.zone.calculated_upper_bound,
              })}
            </p>
            <label>
              Lower boundary ({overrideTarget.zone.unit})
              <input
                type="number"
                step="any"
                value={overrideLower}
                onChange={(event) => setOverrideLower(event.target.value)}
              />
            </label>
            <label>
              Upper boundary ({overrideTarget.zone.unit})
              <input
                type="number"
                step="any"
                value={overrideUpper}
                onChange={(event) => setOverrideUpper(event.target.value)}
              />
            </label>
            <p className="hint">
              Leave a boundary empty for an open-ended zone.
            </p>
            <label>
              Reason for adjustment
              <textarea
                value={overrideReason}
                onChange={(event) => setOverrideReason(event.target.value)}
                minLength={3}
                maxLength={1000}
                required
              />
            </label>
            <div className="row">
              <button type="submit" disabled={busy || overrideReason.trim().length < 3}>
                Save adjustment
              </button>
              <button
                className="ghost"
                type="button"
                onClick={() => setOverrideTarget(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
