import { useRef, type ReactNode } from "react";
import { useReducedMotion } from "../motion";

export type Tone = "ok" | "warn" | "bad";

/**
 * Glass card: title + tag on top, content, source footer.
 * Hover: lifts (CSS) and tilts a few degrees toward the cursor, with a light spot following the mouse.
 */
export default function Card({
  title,
  tag,
  tone,
  source,
  cols = 1,
  rows = 1,
  className = "",
  children,
}: {
  title: string;
  tag?: string;
  tone?: Tone;
  source: string;
  cols?: 1 | 2 | 3 | 4;
  rows?: 1 | 2;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();

  const move = (e: React.MouseEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--mx", `${x * 100}%`);
    el.style.setProperty("--my", `${y * 100}%`);
    if (!reduced) {
      el.style.setProperty("--ry", `${((x - 0.5) * 6).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${((0.5 - y) * 6).toFixed(2)}deg`);
    }
  };
  const leave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };

  return (
    <section ref={ref} className={`card s${cols} r${rows} ${className}`} onMouseMove={move} onMouseLeave={leave}>
      <header className="card-head">
        <h3>{title}</h3>
        {tag && <span className={`tag ${tone ?? ""}`}>{tag}</span>}
      </header>
      <div className="card-body">{children}</div>
      <footer className="foot">
        <i className="dot-ok" />
        {source}
      </footer>
    </section>
  );
}
