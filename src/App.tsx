import { useCallback, useState } from "react";
import { clearToken, getToken, setToken } from "./api";
import { INITIALS, PHOTO } from "./theme";
import Coach from "./views/Coach";
import CoachMemory from "./views/CoachMemory";
import Health from "./views/Health";
import Nutrition from "./views/Nutrition";
import RacePlan from "./views/RacePlan";
import SettingsView from "./views/SettingsView";
import Today from "./views/Today";
import Workouts from "./views/Workouts";

const ICONS: Record<string, JSX.Element> = {
  today: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
    </>
  ),
  health: <path d="M3 12h4l2-6 4 12 2-6h6" />,
  workouts: <path d="M13 3 5 14h6l-1 7 8-11h-6z" />,
  nutrition: (
    <>
      <path d="M12 8c-1-2-3-3-5-2-2 1-3 4-2 7s3 7 5 7c1 0 1.5-.5 2-.5s1 .5 2 .5c2 0 4-4 5-7s0-6-2-7c-2-1-4 0-5 2z" />
      <path d="M12 8c0-2 1-3.5 2.5-4.5" />
    </>
  ),
  race: <path d="M5 21V4M5 4h11l-2 4 2 4H5" />,
  memory: (
    <>
      <circle cx="6" cy="7" r="2" />
      <circle cx="18" cy="6" r="2" />
      <circle cx="12" cy="17" r="2" />
      <path d="m8 7.4 8-1M7 9l4 6.5M17 8l-4 7.5" />
    </>
  ),
  coach: <path d="M21 12a8 8 0 0 1-11.5 7.2L3 21l1.8-5.5A8 8 0 1 1 21 12z" />,
  settings: (
    <>
      <path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0" />
      <circle cx="15" cy="6" r="2.2" />
      <circle cx="9" cy="12" r="2.2" />
      <circle cx="17" cy="18" r="2.2" />
    </>
  ),
};

const TABS = [
  { id: "today", label: "Today" },
  { id: "health", label: "Health" },
  { id: "workouts", label: "Workouts" },
  { id: "nutrition", label: "Nutrition" },
  { id: "race", label: "Race plan" },
  { id: "memory", label: "Coach's memory" },
  { id: "coach", label: "Coach summary" },
  { id: "settings", label: "Settings" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const Icon = ({ id }: { id: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[id]}
  </svg>
);

function Login({ onDone }: { onDone: () => void }) {
  const [value, setValue] = useState("");
  return (
    <form
      className="login card"
      onSubmit={(e) => {
        e.preventDefault();
        setToken(value.trim());
        onDone();
      }}
    >
      <h1>Tri Coach</h1>
      <p className="muted">Enter the access token defined in the backend (API_TOKEN).</p>
      <label>
        Access token
        <input type="password" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="current-password" required />
      </label>
      <button type="submit">Sign in</button>
    </form>
  );
}

export default function App() {
  const [authed, setAuthed] = useState(!!getToken());
  const [tab, setTab] = useState<Tab>("today");

  const logout = useCallback(() => {
    clearToken();
    setAuthed(false);
  }, []);
  const goSettings = useCallback(() => setTab("settings"), []);

  if (!authed) return <Login onDone={() => setAuthed(true)} />;

  return (
    <>
      <nav className="rail" aria-label="Main navigation">
        <span className="badge" aria-hidden="true">{INITIALS}</span>
        {TABS.map((t) => (
          <button
            key={t.id}
            className={t.id === "settings" ? "last" : ""}
            data-tip={t.label}
            aria-label={t.label}
            aria-current={tab === t.id ? "page" : undefined}
            onClick={() => setTab(t.id)}
          >
            <Icon id={t.id} />
          </button>
        ))}
      </nav>
      {/* key = tab: switching screens remounts it, which replays the entrance animations */}
      <main className="shell" key={tab}>
        {tab === "today" && <Today onUnauthorized={logout} />}
        {tab === "health" && <Health onUnauthorized={logout} />}
        {tab === "workouts" && <Workouts onUnauthorized={logout} goSettings={goSettings} />}
        {tab === "nutrition" && <Nutrition onUnauthorized={logout} />}
        {tab === "race" && <RacePlan onUnauthorized={logout} />}
        {tab === "memory" && <CoachMemory onUnauthorized={logout} />}
        {tab === "coach" && <Coach onUnauthorized={logout} />}
        {tab === "settings" && <SettingsView onUnauthorized={logout} onLogout={logout} />}
        <p className="credit">
          Photo: <a href={PHOTO.page} target="_blank" rel="noreferrer">{PHOTO.author}</a> on Unsplash
        </p>
      </main>
    </>
  );
}
