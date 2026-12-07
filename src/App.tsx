import { useState } from "react";
import { clearToken, getToken, setToken } from "./api";
import Coach from "./views/Coach";
import Dashboard from "./views/Dashboard";
import Morning from "./views/Morning";
import Sessions from "./views/Sessions";
import SettingsView from "./views/SettingsView";

const TABS = [
  { id: "dashboard", label: "Tableau" },
  { id: "sessions", label: "Séances" },
  { id: "morning", label: "Matin" },
  { id: "coach", label: "Coach" },
  { id: "settings", label: "Réglages" },
] as const;
type Tab = (typeof TABS)[number]["id"];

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
      <p className="muted">Saisis le jeton d'accès défini dans le backend (API_TOKEN).</p>
      <label>
        Jeton d'accès
        <input type="password" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="current-password" required />
      </label>
      <button type="submit">Se connecter</button>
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
      <main className="shell">
        {tab === "dashboard" && <Dashboard onUnauthorized={logout} goSettings={() => setTab("settings")} />}
        {tab === "sessions" && <Sessions onUnauthorized={logout} />}
        {tab === "morning" && <Morning onUnauthorized={logout} />}
        {tab === "coach" && <Coach onUnauthorized={logout} />}
        {tab === "settings" && <SettingsView onUnauthorized={logout} onLogout={logout} />}
      </main>
      <nav className="tabs" aria-label="Navigation principale">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} aria-current={tab === t.id ? "page" : undefined}>
            {t.label}
          </button>
        ))}
      </nav>
    </>
  );
}
