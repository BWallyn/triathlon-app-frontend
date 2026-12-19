import { useCount } from "../motion";

/** Big light-weight number that counts up from zero. */
export default function Big({
  value,
  digits = 0,
  unit,
  format,
}: {
  value: number;
  digits?: number;
  unit?: string;
  format?: (n: number) => string;
}) {
  const v = useCount(value);
  return (
    <div className="big num">
      {format ? format(v) : v.toFixed(digits)}
      {unit && <small>{unit}</small>}
    </div>
  );
}
