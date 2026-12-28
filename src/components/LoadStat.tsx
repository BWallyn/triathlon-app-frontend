import type { ReactNode } from "react";
import Big from "./Big";
import HoverTip from "./HoverTip";

const INFO = {
  ctl: {
    label: "Fitness · CTL",
    what: "Chronic Training Load: your long-term load, over about 42 days.",
    formula: "CTL = previous CTL + (today’s load − previous CTL) × (1 − e^(−1/42))",
    read: "Rises slowly with regular training. Underestimated while the imported history is short.",
  },
  atl: {
    label: "Fatigue · ATL",
    what: "Acute Training Load: your recent load, over about 7 days.",
    formula: "ATL = previous ATL + (today’s load − previous ATL) × (1 − e^(−1/7))",
    read: "Reacts fast to hard days and drops fast with rest.",
  },
  tsb: {
    label: "Form · TSB",
    what: "Training Stress Balance: freshness at the start of the day.",
    formula: "TSB = yesterday’s CTL − yesterday’s ATL",
    read: "Negative: recent load is above your usual. Positive: you are fresher. It is not today’s CTL − ATL.",
  },
} as const;

const LOAD =
  "Daily load: power TSS for rides with power (1 h at FTP = 100), otherwise from average heart rate " +
  "(1 h at threshold HR = 100). A day without a session counts 0. All values are estimates.";

const Line = ({ children }: { children: ReactNode }) => (
  <span style={{ display: "block", marginTop: 6 }}>{children}</span>
);

/** One load metric (CTL, ATL or TSB) with its explanation on hover. */
export default function LoadStat({ metric, value }: { metric: keyof typeof INFO; value: number }) {
  const i = INFO[metric];
  return (
    <HoverTip
      style={{ cursor: "help" }}
      text={
        <>
          <b>{i.label}</b>
          <Line>{i.what}</Line>
          <Line>{i.formula}</Line>
          <Line>{i.read}</Line>
          <Line>{LOAD}</Line>
        </>
      }
    >
      <p className="eyebrow">{i.label} ⓘ</p>
      <Big value={value} digits={1} />
    </HoverTip>
  );
}
