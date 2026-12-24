import { useState } from "react";
import { api } from "../../api";
import Card from "../../components/Card";
import { useResource } from "../../hooks";

const FIELDS = [
  ["calories", "Energy (kcal)"], ["protein", "Protein (g)"], ["carbohydrates", "Carbs (g)"], ["fat", "Fat (g)"],
  ["fiber", "Fibre (g)"], ["sugars", "Sugars (g)"], ["saturated_fat", "Saturated fat (g)"], ["sodium", "Sodium (mg)"],
] as const;
type Key = (typeof FIELDS)[number][0];
type Food = Record<Key, number | null> & {
  id: number; name: string; brand: string | null; source: string; unit_type: "g" | "ml"; complete: boolean; approx_fields: string[];
};

const show = (v: number | null) => (v == null ? "?" : String(v));

export default function Foods({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [q, setQ] = useState("");
  const { data, error, loading, reload } = useResource<Food[]>(`/nutrition/foods?q=${encodeURIComponent(q)}`, onUnauthorized);
  const [editing, setEditing] = useState<Food | null>(null);
  const [form, setForm] = useState<Record<string, string>>({ unit_type: "g" });
  const [msg, setMsg] = useState<string | null>(null);

  const reset = (f: Food | null) => {
    setEditing(f);
    setForm(
      f
        ? { name: f.name, brand: f.brand ?? "", unit_type: f.unit_type, ...Object.fromEntries(FIELDS.map(([k]) => [k, f[k]?.toString() ?? ""])) }
        : { unit_type: "g" },
    );
  };

  const run = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      setMsg(done);
      reset(null);
      await reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error");
    }
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const body = {
      name: form.name,
      brand: form.brand || null,
      unit_type: form.unit_type,
      // empty field = unknown (null), never zero
      ...Object.fromEntries(FIELDS.map(([k]) => [k, form[k] ? Number(form[k].replace(",", ".")) : null])),
    };
    void run(
      () => api(editing ? `/nutrition/foods/${editing.id}` : "/nutrition/foods", { method: editing ? "PATCH" : "POST", body: JSON.stringify(body) }),
      "Saved.",
    );
  };

  const input = (key: string, label: string, required = false) => (
    <label key={key}>
      {label}
      <input value={form[key] ?? ""} onChange={(e) => setForm({ ...form, [key]: e.target.value })} required={required} />
    </label>
  );

  return (
    <>
      <Card title="Foods" cols={2} source="Ciqual (ANSES) · Custom">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search (English names for Ciqual)" aria-label="Search foods" />
        {error && <p className="error">{error}</p>}
        {!loading && data?.length === 0 && <p className="muted">No food found.</p>}
        <ul className="list stack">
          {data?.map((f) => (
            <li key={f.id} className="session other">
              <div className="session-head static">
                <span>{f.name}{f.brand ? ` · ${f.brand}` : ""}</span>
                <span>
                  <button className="ghost" onClick={() => reset(f)}>Edit</button>
                  <button className="x" aria-label={`Archive ${f.name}`} onClick={() => window.confirm(`Archive ${f.name}?`) && void run(() => api(`/nutrition/foods/${f.id}`, { method: "DELETE" }), "Archived.")}>×</button>
                </span>
              </div>
              <div className="session-meta num">
                Per 100 {f.unit_type}: {show(f.calories)} kcal · P {show(f.protein)} · C {show(f.carbohydrates)} · F {show(f.fat)} · {f.source}
                {!f.complete && " · incomplete"}
                {f.approx_fields.length > 0 && " · some values are traces or below detection"}
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Card title={editing ? "Edit food" : "New food"} cols={2} className="fit" source="Values per 100 g or 100 ml">
        <form onSubmit={save}>
          {input("name", "Name", true)}
          {input("brand", "Brand")}
          <label>
            Unit
            <select value={form.unit_type} onChange={(e) => setForm({ ...form, unit_type: e.target.value })}>
              <option value="g">per 100 g</option>
              <option value="ml">per 100 ml</option>
            </select>
          </label>
          <div className="row">{FIELDS.slice(0, 4).map(([k, l]) => input(k, l))}</div>
          <div className="row">{FIELDS.slice(4).map(([k, l]) => input(k, l))}</div>
          {msg && <p className="muted">{msg}</p>}
          <button type="submit">Save</button>
          {editing && <button type="button" className="ghost" onClick={() => reset(null)}>Cancel</button>}
        </form>
      </Card>
    </>
  );
}
