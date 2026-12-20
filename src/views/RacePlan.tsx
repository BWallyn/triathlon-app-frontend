import { useState } from "react";
import { api, type Activity, type Phase, type Race } from "../api";
import Card from "../components/Card";
import Head from "../components/Head";
import HoverTip from "../components/HoverTip";
import { SPORT_LABEL, dayLabel, daysUntil, hm, mondayOf, shortDate, todayIso } from "../format";
import { addDays } from "../health";
import { useResource } from "../hooks";
import { GARMIN } from "../theme";

const DAY = 86_400_000;
const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const inDays = (n: number) => (n === 0 ? "today" : n === 1 ? "in 1 day" : `in ${n} days`);

function Timeline({ races, phases, today }: { races: Race[]; phases: Phase[]; today: string }) {
  const dates = [today, ...races.map((r) => r.race_date), ...phases.flatMap((p) => [p.start_day, p.end_day])].sort();
  const start = addDays(dates[0], -3);
  const end = addDays(dates[dates.length - 1], 3);
  const span = ms(end) - ms(start);
  const pct = (iso: string) => ((ms(iso) - ms(start)) / span) * 100;

  // Greedy lanes so overlapping phases stack instead of covering each other.
  const lanes: number[] = [];
  const placed = [...phases]
    .sort((a, b) => (a.start_day < b.start_day ? -1 : 1))
    .map((p) => {
      let lane = lanes.findIndex((endMs) => endMs < ms(p.start_day));
      if (lane === -1) lane = lanes.length;
      lanes[lane] = ms(p.end_day);
      return { p, lane };
    });

  // Month ticks.
  const ticks: string[] = [];
  const d = new Date(ms(start));
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + 1);
  while (d.getTime() < ms(end)) {
    ticks.push(d.toISOString().slice(0, 10));
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  const every = Math.max(1, Math.ceil(ticks.length / 8));

  return (
    <div className="tl">
      <div className="tl-races">
        {races.map((r) => (
          <HoverTip
            key={r.id}
            className="tl-race"
            style={{ left: `${pct(r.race_date)}%` }}
            text={
              <>
                <b>{r.name}</b>
                <div>
                  <span>{shortDate(r.race_date)}</span>
                  <span>{r.is_main ? "Main race" : (r.distance ?? "")}</span>
                </div>
              </>
            }
          >
            <span className={`tl-flag${r.is_main ? "" : " sec"}`}>{r.name}</span>
          </HoverTip>
        ))}
      </div>
      <div className="tl-track" style={{ height: Math.max(1, lanes.length) * 34 + 8 }}>
        {ticks.map((t, i) => (
          <span key={t} className="tl-grid" style={{ left: `${pct(t)}%` }}>
            {i % every === 0 && <em>{new Date(ms(t)).toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" })}</em>}
          </span>
        ))}
        {placed.map(({ p, lane }) => (
          <HoverTip
            key={p.id}
            className="tl-phase"
            style={{ left: `${pct(p.start_day)}%`, width: `${Math.max(0.8, ((ms(p.end_day) - ms(p.start_day) + DAY) / span) * 100)}%`, top: lane * 34 + 4 }}
            text={<><b>{p.name}</b><div><span>{shortDate(p.start_day)} – {shortDate(p.end_day)}</span><span>{Math.round((ms(p.end_day) - ms(p.start_day)) / DAY / 7 * 10) / 10} wk</span></div></>}
          >
            <span>{p.name}</span>
          </HoverTip>
        ))}
        {races.map((r) => (
          <span key={r.id} className={`tl-line${r.is_main ? "" : " sec"}`} style={{ left: `${pct(r.race_date)}%` }} />
        ))}
        <span className="tl-today" style={{ left: `${pct(today)}%` }}><em>Today</em></span>
      </div>
    </div>
  );
}

export default function RacePlan({ onUnauthorized }: { onUnauthorized: () => void }) {
  const races = useResource<Race[]>("/plan/races", onUnauthorized);
  const phases = useResource<Phase[]>("/plan/phases", onUnauthorized);
  const acts = useResource<Activity[]>("/activities?limit=200", onUnauthorized);
  const [rf, setRf] = useState({ name: "", race_date: "", distance: "", is_main: false });
  const [pf, setPf] = useState({ name: "", start_day: "", end_day: "" });
  const [msg, setMsg] = useState<string | null>(null);

  const today = todayIso();
  const rs = races.data ?? [];
  const ps = phases.data ?? [];
  const main = rs.find((r) => r.is_main);
  const nDays = main ? daysUntil(main.race_date, today) : null;
  const sortedRaces = [...rs].sort((a, b) => Number(b.is_main) - Number(a.is_main)); // main race first
  const current = ps.find((p) => p.start_day <= today && today <= p.end_day);
  const monday = mondayOf(today);
  const week = (acts.data ?? []).filter((a) => a.start_time.slice(0, 10) >= monday).sort((a, b) => (a.start_time < b.start_time ? -1 : 1));

  const run = async (fn: () => Promise<unknown>, after: () => Promise<void>) => {
    try {
      await fn();
      setMsg(null);
      await after();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error");
    }
  };

  const addRace = (e: React.FormEvent) => {
    e.preventDefault();
    void run(
      () =>
        api("/plan/races", {
          method: "POST",
          body: JSON.stringify({
            name: rf.name.trim(),
            race_date: rf.race_date,
            distance: rf.distance.trim() || null,
            is_main: rf.is_main,
          }),
        }),
      async () => {
        setRf({ name: "", race_date: "", distance: "", is_main: false });
        await races.reload();
      },
    );
  };
  const addPhase = (e: React.FormEvent) => {
    e.preventDefault();
    void run(
      () => api("/plan/phases", { method: "POST", body: JSON.stringify({ name: pf.name.trim(), start_day: pf.start_day, end_day: pf.end_day }) }),
      async () => {
        setPf({ name: "", start_day: "", end_day: "" });
        await phases.reload();
      },
    );
  };

  const errors = [races.error, phases.error, acts.error].filter((e): e is string => !!e);

  return (
    <>
      <Head
        first={main ? `Main race: ${main.name}.` : "No main race set."}
        second={
          main && nDays != null
            ? nDays >= 0
              ? `${nDays} day${nDays === 1 ? "" : "s"} to go.`
              : "This race is behind you."
            : "Tick “Main race” when adding one."
        }
        facts={[
          main && `${shortDate(main.race_date)}${main.distance ? ` · ${main.distance}` : ""}`,
          current && `Phase: ${current.name}`,
          main && nDays != null && nDays >= 0 && `${Math.floor(nDays / 7)} weeks and ${nDays % 7} days`,
        ]}
      />
      {[...errors, msg].filter((e): e is string => !!e).map((e) => (
        <p key={e} className="error">{e}</p>
      ))}

      <div className="grid">
        <Card title="Timeline" cols={4} tag={`${rs.length} race${rs.length === 1 ? "" : "s"} · ${ps.length} phase${ps.length === 1 ? "" : "s"}`} source="Race plan">
          {rs.length + ps.length > 0 ? <Timeline races={rs} phases={ps} today={today} /> : <p className="muted">Nothing planned yet. Add your races and phases below.</p>}
        </Card>

        <Card
          title="Races"
          cols={2}
          tag={main ? `Main ${nDays != null && nDays >= 0 ? inDays(nDays) : "past"}` : "No main race"}
          tone={main ? undefined : "warn"}
          source="Race plan"
        >
          <ul className="list">
            {sortedRaces.map((r) => (
              <li key={r.id} className="session other">
                <div className="session-head static">
                  <span>
                    {r.name} {r.is_main && <span className="tag">Main</span>}
                  </span>
                  <span>
                    {!r.is_main && (
                      <button
                        className="ghost"
                        style={{ minHeight: 28, padding: "0 0.7rem", fontSize: 12 }}
                        onClick={() => void run(() => api(`/plan/races/${r.id}/main`, { method: "POST" }), races.reload)}
                      >
                        Make main
                      </button>
                    )}
                    <button className="x" aria-label={`Delete ${r.name}`} onClick={() => void run(() => api(`/plan/races/${r.id}`, { method: "DELETE" }), races.reload)}>×</button>
                  </span>
                </div>
                <div className="session-meta num">
                  {shortDate(r.race_date)}{r.distance ? ` · ${r.distance}` : ""} · {daysUntil(r.race_date, today) >= 0 ? inDays(daysUntil(r.race_date, today)) : "past"}
                </div>
              </li>
            ))}
          </ul>
          <form onSubmit={addRace} className="stack">
            <label>Name<input value={rf.name} onChange={(e) => setRf({ ...rf, name: e.target.value })} maxLength={120} required /></label>
            <div className="row">
              <label>Date<input type="date" value={rf.race_date} onChange={(e) => setRf({ ...rf, race_date: e.target.value })} required /></label>
              <label>Distance (free text)<input value={rf.distance} onChange={(e) => setRf({ ...rf, distance: e.target.value })} maxLength={60} /></label>
            </div>
            <label className="check" style={{ marginBottom: "0.85rem" }}>
              <input type="checkbox" checked={rf.is_main} onChange={(e) => setRf({ ...rf, is_main: e.target.checked })} />
              <span>Main race (the countdown targets it)</span>
            </label>
            <button type="submit">Add race</button>
          </form>
        </Card>

        <Card title="Phases" cols={2} tag={current ? `Now: ${current.name}` : undefined} source="Race plan">
          <ul className="list">
            {ps.map((p) => (
              <li key={p.id} className="session other">
                <div className="session-head static">
                  <span>{p.name}</span>
                  <button className="x" aria-label={`Delete ${p.name}`} onClick={() => void run(() => api(`/plan/phases/${p.id}`, { method: "DELETE" }), phases.reload)}>×</button>
                </div>
                <div className="session-meta num">{shortDate(p.start_day)} – {shortDate(p.end_day)}</div>
              </li>
            ))}
          </ul>
          <form onSubmit={addPhase} className="stack">
            <label>Name<input value={pf.name} onChange={(e) => setPf({ ...pf, name: e.target.value })} maxLength={120} required /></label>
            <div className="row">
              <label>Start<input type="date" value={pf.start_day} onChange={(e) => setPf({ ...pf, start_day: e.target.value })} required /></label>
              <label>End<input type="date" value={pf.end_day} min={pf.start_day} onChange={(e) => setPf({ ...pf, end_day: e.target.value })} required /></label>
            </div>
            <button type="submit">Add phase</button>
          </form>
        </Card>

        <Card title="This week's sessions" cols={4} tag={`${week.length} completed`} source={GARMIN}>
          {week.length === 0 && <p className="muted">No completed session this week.</p>}
          <ul className="list">
            {week.map((a) => (
              <li key={a.id} className={`session ${a.sport}`}>
                <div className="session-head static">
                  <span>{SPORT_LABEL[a.sport]}{a.indoor ? " · indoor" : ""}</span>
                  <span className="num">{hm(a.duration_s)}</span>
                </div>
                <div className="session-meta num">{dayLabel(a.start_time)}</div>
              </li>
            ))}
          </ul>
          <p className="muted">Completed sessions only: planned sessions are not stored.</p>
        </Card>
      </div>
    </>
  );
}