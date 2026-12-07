import { useEffect, useState } from "react";
import { api, type Settings } from "../api";
import { useResource } from "../hooks";

type Key = "hr_max" | "hr_rest" | "lthr" | "trimp_b" | "ftp_w";

const FIELDS: { key: Key; label: string; hint: string }[] = [
  { key: "hr_max", label: "FC max (bpm)", hint: "Issue d'un test ou de ta valeur max observée, pas d'une formule." },
  { key: "hr_rest", label: "FC repos (bpm)", hint: "Ta FC de repos de référence." },
  { key: "lthr", label: "FC au seuil (bpm)", hint: "Sert à normaliser la charge FC : 60 min au seuil = 100." },
  { key: "trimp_b", label: "Coefficient TRIMP", hint: "Littérature : 1,92 (hommes) ou 1,67 (femmes). À toi de choisir." },
  { key: "ftp_w", label: "FTP home trainer (W)", hint: "Mesurée avec le capteur du home trainer. Ne s'applique pas à la route (pas de capteur)." },
];

export default function SettingsView({ onUnauthorized, onLogout }: { onUnauthorized: () => void; onLogout: () => void }) {
  const { data } = useResource<Settings>("/settings", onUnauthorized);
  const [vals, setVals] = useState<Record<Key, string>>({ hr_max: "", hr_rest: "", lthr: "", trimp_b: "", ftp_w: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (data) {
      setVals(Object.fromEntries(FIELDS.map((f) => [f.key, data[f.key]?.toString() ?? ""])) as Record<Key, string>);
    }
  }, [data]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = Object.fromEntries(FIELDS.map((f) => [f.key, vals[f.key] === "" ? null : Number(vals[f.key].replace(",", "."))]));
    try {
      await api("/settings", { method: "PUT", body: JSON.stringify(body) });
      setMsg({ ok: true, text: "Réglages enregistrés." });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Erreur" });
    }
  };

  return (
    <>
      <h1>Réglages</h1>
      <p className="muted" style={{ marginTop: "0.5rem" }}>
        Aucune valeur par défaut : tant qu'un réglage manque, les charges qui en dépendent restent non calculables.
      </p>
      <form className="panel section" onSubmit={save}>
        {FIELDS.map((f) => (
          <label key={f.key}>
            {f.label}
            <input inputMode="decimal" value={vals[f.key]} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
            <span className="hint">{f.hint}</span>
          </label>
        ))}
        {msg && <p className={msg.ok ? "muted" : "error"}>{msg.text}</p>}
        <button type="submit">Enregistrer</button>
      </form>
      <button className="ghost section" onClick={onLogout}>Se déconnecter</button>
    </>
  );
}
