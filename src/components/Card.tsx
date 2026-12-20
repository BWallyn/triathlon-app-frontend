import { useRef, type ReactNode } from "react";

export type Tone = "ok" | "warn" | "bad";

/**
 * Glass card: title + tag on top, content, source footer.
 * Hover: lifts (CSS), with a light spot following the mouse.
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

  const move = (e: React.MouseEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
    el.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
  };

  return (
    <section ref={ref} className={`card s${cols} r${rows} ${className}`} onMouseMove={move}>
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