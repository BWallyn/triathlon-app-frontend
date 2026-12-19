import type { ReactNode } from "react";

/** Screen opening: date line, headline sentence (second half in the accent), then up to 3 facts split by slashes. */
export default function Head({
  first,
  second,
  facts = [],
  aside,
}: {
  first: string;
  second?: string;
  facts?: (string | false | null | undefined)[];
  aside?: ReactNode;
}) {
  const date = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const shown = facts.filter((f): f is string => typeof f === "string" && f !== "").slice(0, 3);
  return (
    <header className="head">
      <div>
        <p className="dateline">{date}</p>
        <h1>
          {first} {second && <span className="acc">{second}</span>}
        </h1>
        {shown.length > 0 && (
          <p className="facts">
            {shown.map((f, i) => (
              <span key={f}>
                {i > 0 && <span className="sl"> / </span>}
                {f}
              </span>
            ))}
          </p>
        )}
      </div>
      {aside && <div className="head-aside">{aside}</div>}
    </header>
  );
}
