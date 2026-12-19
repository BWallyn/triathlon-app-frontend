import { useState, type CSSProperties, type ReactNode } from "react";

/** Wraps any element and shows a tooltip that follows the pointer. */
export default function HoverTip({
  text,
  children,
  className = "",
  style,
}: {
  text: ReactNode;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  return (
    <div
      className={`hovertip ${className}`}
      style={style}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setPos({ x: e.clientX - r.left, y: e.clientY - r.top });
      }}
      onMouseLeave={() => setPos(null)}
    >
      {children}
      {pos && (
        <div className="tip" style={{ left: pos.x + 12, top: pos.y + 12 }}>
          {text}
        </div>
      )}
    </div>
  );
}
