import type { Sport } from "../api";
import { ACCENT } from "../theme";

export { ACCENT };
export const TICK = { fontSize: 11, fill: "rgba(255,255,255,0.7)" };
export const GRID = "rgba(255,255,255,0.12)";
export const CURSOR_LINE = { stroke: "rgba(255,255,255,0.55)", strokeWidth: 1 };
export const CURSOR_BAR = { fill: "rgba(255,255,255,0.08)" };
export const WHITE = "#FFFFFF";

/** Sports are told apart by white opacity; the accent is kept for the one thing that matters. */
export const SPORT_FILL: Record<Sport, string> = {
  swim: "rgba(255,255,255,1)",
  bike: "rgba(255,255,255,0.62)",
  run: "rgba(255,255,255,0.34)",
  other: "rgba(255,255,255,0.16)",
};
