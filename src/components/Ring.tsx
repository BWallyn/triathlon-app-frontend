import { useEffect, useState, type ReactNode } from "react";
import { useReducedMotion } from "../motion";
import { ACCENT } from "../theme";
import HoverTip from "./HoverTip";

/** Progress ring that sweeps to its value on mount; hover shows `tip`. */
export default function Ring({
  value,
  max,
  tip,
  size = 132,
  stroke = 10,
  children,
}: {
  value: number;
  max: number;
  tip: ReactNode;
  size?: number;
  stroke?: number;
  children?: ReactNode;
}) {
  const reduced = useReducedMotion();
  const [p, setP] = useState(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) {
      setP(1);
      return;
    }
    const id = requestAnimationFrame(() => setP(1));
    return () => cancelAnimationFrame(id);
  }, [reduced]);

  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = Math.min(1, Math.max(0, value / max));
  return (
    <HoverTip text={tip} className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={ACCENT}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac * p)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: reduced ? "none" : "stroke-dashoffset 1s cubic-bezier(.2,.7,.2,1)" }}
        />
      </svg>
      <div className="ring-center">{children}</div>
    </HoverTip>
  );
}
