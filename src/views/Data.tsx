import { useState } from "react";
import Seg from "../components/Seg";
import Morning from "./Morning";
import Sessions from "./Sessions";

type Part = "training" | "recovery";

export default function Data({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [part, setPart] = useState<Part>("training");
  return (
    <>
      <h1>Add data</h1>
      <p className="muted" style={{ margin: "0.5rem 0 1rem" }}>
        Import sessions from Garmin, or log how you feel this morning.
      </p>
      <Seg
        value={part}
        onChange={setPart}
        label="Type of data"
        options={[
          { v: "training", label: "Training" },
          { v: "recovery", label: "Recovery" },
        ]}
      />
      {part === "training" ? <Sessions onUnauthorized={onUnauthorized} /> : <Morning onUnauthorized={onUnauthorized} />}
    </>
  );
}
