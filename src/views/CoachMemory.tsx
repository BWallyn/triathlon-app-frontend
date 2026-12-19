import { useEffect, useMemo, useRef, useState } from "react";
import type { Activity, Phase, Race, Wellness } from "../api";
import Card from "../components/Card";
import Head from "../components/Head";
import { SPORT_LABEL, hm, shortDate } from "../format";
import { useResource } from "../hooks";
import { useReducedMotion } from "../motion";
import { ACCENT, GARMIN, MANUAL } from "../theme";

type Kind = "workouts" | "notes" | "plans";

interface MemNode {
  kind: Kind;
  day: string;
  label: string;
  x: number;
  y: number;
  z: number;
}

const COLOR: Record<Kind, string> = { workouts: ACCENT, notes: "#FFFFFF", plans: "#9FB0C8" };
const KIND_LABEL: Record<Kind, string> = { workouts: "Workouts", notes: "Notes", plans: "Plans" };
const MAX_NODES = 160;
const trunc = (s: string, n = 70) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function build(acts: Activity[], wellness: Wellness[], races: Race[], phases: Phase[]) {
  const raw: { kind: Kind; day: string; label: string }[] = [];
  for (const a of acts) {
    const day = a.start_time.slice(0, 10);
    raw.push({ kind: "workouts", day, label: `${SPORT_LABEL[a.sport]} · ${shortDate(day)} · ${hm(a.duration_s)}` });
    if (a.notes) raw.push({ kind: "notes", day, label: `Session note · ${shortDate(day)} · ${trunc(a.notes)}` });
  }
  for (const w of wellness) if (w.notes) raw.push({ kind: "notes", day: w.day, label: `${shortDate(w.day)} · ${trunc(w.notes)}` });
  for (const r of races) raw.push({ kind: "plans", day: r.race_date, label: `Race · ${r.name} · ${shortDate(r.race_date)}` });
  for (const p of phases) raw.push({ kind: "plans", day: p.start_day, label: `Phase · ${p.name} · ${shortDate(p.start_day)} – ${shortDate(p.end_day)}` });
  raw.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  const picked = raw.slice(-MAX_NODES);
  const n = picked.length;
  // Fibonacci sphere, ordered by date from top to bottom.
  const nodes: MemNode[] = picked.map((p, i) => {
    const y = n > 1 ? 1 - (i / (n - 1)) * 2 : 0;
    const rad = Math.sqrt(Math.max(0, 1 - y * y));
    const phi = i * 2.399963;
    return { ...p, x: Math.cos(phi) * rad, y, z: Math.sin(phi) * rad };
  });
  const edges: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    if (i + 1 < n) edges.push([i, i + 1]);
    if (i + 2 < n) edges.push([i, i + 2]);
  }
  return { nodes, edges };
}

function Cloud({ nodes, edges }: { nodes: MemNode[]; edges: [number, number][] }) {
  const reduced = useReducedMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<MemNode | null>(null);

  useEffect(() => {
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;

    let w = 0;
    let h = 0;
    const resize = () => {
      const r = cv.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      w = r.width;
      h = r.height;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    let mx = -1e9;
    let my = -1e9;
    const onMove = (e: MouseEvent) => {
      const r = cv.getBoundingClientRect();
      mx = e.clientX - r.left;
      my = e.clientY - r.top;
      if (tip.current) tip.current.style.transform = `translate(${mx + 14}px, ${my + 14}px)`;
    };
    const onLeave = () => {
      mx = -1e9;
      my = -1e9;
    };
    cv.addEventListener("mousemove", onMove);
    cv.addEventListener("mouseleave", onLeave);

    const BASE = 0.0032; // rad per frame
    const TILT = 0.38;
    const cosT = Math.cos(TILT);
    const sinT = Math.sin(TILT);
    let rot = 0;
    let speed = reduced ? 0 : BASE;
    let hov = -1;
    let raf = 0;
    const adj: Set<number>[] = nodes.map(() => new Set<number>());
    for (const [a, b] of edges) {
      adj[a].add(b);
      adj[b].add(a);
    }

    const frame = () => {
      const target = reduced ? 0 : hov >= 0 ? BASE * 0.12 : BASE;
      speed += (target - speed) * 0.08;
      rot += speed;
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      const R = Math.min(w, h) * 0.36;
      const px: number[] = [];
      const py: number[] = [];
      const depth: number[] = [];
      for (const n of nodes) {
        const x1 = n.x * cos + n.z * sin;
        const z1 = -n.x * sin + n.z * cos;
        const y1 = n.y * cosT - z1 * sinT;
        const z2 = n.y * sinT + z1 * cosT;
        const s = 3 / (3 - z2);
        px.push(w / 2 + x1 * R * s);
        py.push(h / 2 + y1 * R * s);
        depth.push((z2 + 1) / 2);
      }

      // Hover: nearest projected dot within 14 px.
      let best = -1;
      let bd = 14 * 14;
      for (let i = 0; i < nodes.length; i++) {
        const d = (px[i] - mx) ** 2 + (py[i] - my) ** 2;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      if (best !== hov) {
        hov = best;
        setHovered(best >= 0 ? nodes[best] : null);
        cv.style.cursor = best >= 0 ? "pointer" : "default";
      }

      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1;
      for (const [a, b] of edges) {
        const lit = hov >= 0 && (a === hov || b === hov);
        const dim = hov >= 0 && !lit;
        const t = (depth[a] + depth[b]) / 2;
        ctx.strokeStyle = lit ? "rgba(255,255,255,0.9)" : `rgba(255,255,255,${(dim ? 0.04 : 0.1) + 0.12 * t})`;
        ctx.beginPath();
        ctx.moveTo(px[a], py[a]);
        ctx.lineTo(px[b], py[b]);
        ctx.stroke();
      }
      const order = nodes.map((_, i) => i).sort((a, b) => depth[a] - depth[b]);
      for (const i of order) {
        const n = nodes[i];
        const lit = i === hov || (hov >= 0 && adj[hov].has(i));
        const dim = hov >= 0 && !lit;
        const r = (2 + 2.2 * depth[i]) * (i === hov ? 1.9 : 1);
        ctx.globalAlpha = dim ? 0.3 : 0.45 + 0.55 * depth[i];
        ctx.fillStyle = COLOR[n.kind];
        ctx.beginPath();
        ctx.arc(px[i], py[i], r, 0, Math.PI * 2);
        ctx.fill();
        if (i === hov) {
          ctx.globalAlpha = 1;
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(px[i], py[i], r + 4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.lineWidth = 1;
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      cv.removeEventListener("mousemove", onMove);
      cv.removeEventListener("mouseleave", onLeave);
    };
  }, [nodes, edges, reduced]);

  return (
    <div className="cloud">
      <canvas ref={canvas} aria-label="Cloud of your sessions, notes and plans" role="img" />
      <div ref={tip} className="tip cloud-tip" style={{ opacity: hovered ? 1 : 0 }}>
        {hovered && (
          <>
            <b>{KIND_LABEL[hovered.kind]}</b>
            <div><span>{hovered.label}</span></div>
          </>
        )}
      </div>
    </div>
  );
}

export default function CoachMemory({ onUnauthorized }: { onUnauthorized: () => void }) {
  const acts = useResource<Activity[]>("/activities?limit=200", onUnauthorized);
  const wellness = useResource<Wellness[]>("/wellness?days=365", onUnauthorized);
  const races = useResource<Race[]>("/plan/races", onUnauthorized);
  const phases = useResource<Phase[]>("/plan/phases", onUnauthorized);

  const { nodes, edges } = useMemo(
    () => build(acts.data ?? [], wellness.data ?? [], races.data ?? [], phases.data ?? []),
    [acts.data, wellness.data, races.data, phases.data],
  );
  const count = (k: Kind) => nodes.filter((n) => n.kind === k).length;
  const errors = [acts.error, wellness.error, races.error, phases.error].filter((e): e is string => !!e);

  return (
    <>
      <Head
        first={`${count("workouts")} session${count("workouts") === 1 ? "" : "s"} and ${count("notes")} note${count("notes") === 1 ? "" : "s"},`}
        second={`${count("plans")} plan item${count("plans") === 1 ? "" : "s"}.`}
        facts={[nodes.length > 0 && `${shortDate(nodes[0].day)} – ${shortDate(nodes[nodes.length - 1].day)}`, nodes.length >= MAX_NODES && `Showing the latest ${MAX_NODES} items`]}
      />
      {errors.map((e) => (
        <p key={e} className="error">{e}</p>
      ))}
      <div className="grid">
        <Card title="Coach's memory" cols={4} tag={`${nodes.length} items`} source={`${GARMIN} · ${MANUAL} · Race plan`}>
          {nodes.length > 0 ? (
            <>
              <Cloud nodes={nodes} edges={edges} />
              <div className="legend">
                {(Object.keys(COLOR) as Kind[]).map((k) => (
                  <span key={k}>
                    <i className="dot" style={{ background: COLOR[k] }} />
                    {KIND_LABEL[k]} <b>{count(k)}</b>
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p className="muted">Nothing to show yet. Sessions, notes, races and phases appear here as you add them.</p>
          )}
        </Card>
      </div>
    </>
  );
}
