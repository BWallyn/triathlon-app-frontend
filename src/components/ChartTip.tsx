import { shortDate } from "../format";

interface Entry {
  name?: string | number;
  value?: number | string | null;
  dataKey?: string | number;
}

const ISO = /^\d{4}-\d{2}-\d{2}/;

/** Tooltip body for recharts: date (or title) on top, then one line per series. */
export default function ChartTip({
  active,
  payload,
  label,
  title,
  fmt,
  labelFmt,
}: {
  active?: boolean;
  payload?: Entry[];
  label?: string | number;
  title?: string;
  /** Returns [series name, formatted value]. */
  fmt?: (key: string, value: number, name: string) => [string, string];
  labelFmt?: (l: string) => string;
}) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter((p) => typeof p.value === "number");
  if (!rows.length) return null;
  const l = label == null ? "" : String(label);
  const head = l ? (labelFmt ? labelFmt(l) : ISO.test(l) ? shortDate(l) : l) : title;
  return (
    <div className="tip static">
      {head && <b>{head}</b>}
      {rows.map((p, i) => {
        const key = String(p.dataKey ?? p.name ?? i);
        const name = String(p.name ?? p.dataKey ?? "");
        const [n, v] = fmt ? fmt(key, p.value as number, name) : [name, String(p.value)];
        return (
          <div key={`${key}-${i}`}>
            <span>{n}</span>
            <span className="num">{v}</span>
          </div>
        );
      })}
    </div>
  );
}
