import { useState } from "react";
import { clearToken, getToken, setToken } from "./api";
import Coach from "./views/Coach";
import Dashboard from "./views/Dashboard";
import Data from "./views/Data";
import SettingsView from "./views/SettingsView";

const ICONS: Record<string, JSX.Element> = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="9" rx="2" />
      <rect x="14" y="3" width="7" height="5" rx="2" />
      <rect x="14" y="12" width="7" height="9" rx="2" />
      <rect x="3" y="16" width="7" height="5" rx="2" />
    </>
  ),
  data: <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />,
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
  { id: "dashboard", label: "Dashboard" },
  { id: "data", label: "Add data" },
  { id: "coach", label: "Coach" },
] as const;
type Tab = (typeof TABS)[number]["id"] | "settings";

const Icon = ({ id }: { id: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[id]}
  </svg>
);

function Login({ onDone }: { onDone: () => void }) {
  const [value, setValue] = useState("");
  return (
    <form
      className="login"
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
  const [tab, setTab] = useState<Tab>("dashboard");

  const logout = () => {
    clearToken();
    setAuthed(false);
  };
  if (!authed) return <Login onDone={() => setAuthed(true)} />;

  return (
    <>
      <header className="topbar">
        <span className="brand">Tri Coach</span>
        <span className="actions">
          <span className="date">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</span>
          <button
            className="icon-btn"
            aria-label="Settings"
            aria-current={tab === "settings" ? "page" : undefined}
            onClick={() => setTab("settings")}
          >
            <Icon id="settings" />
          </button>
        </span>
      </header>
      <main className="shell">
        {tab === "dashboard" && <Dashboard onUnauthorized={logout} goSettings={() => setTab("settings")} />}
        {tab === "data" && <Data onUnauthorized={logout} />}
        {tab === "coach" && <Coach onUnauthorized={logout} />}
        {tab === "settings" && <SettingsView onUnauthorized={logout} onLogout={logout} />}
      </main>
      <nav className="tabs" aria-label="Main navigation">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} aria-current={tab === t.id ? "page" : undefined}>
            <Icon id={t.id} />
            {t.label}
          </button>
        ))}
      </nav>
    </>
  );
}
