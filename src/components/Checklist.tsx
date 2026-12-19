import { useState } from "react";
import Card from "./Card";

const KEY = "tri_checklist";

interface Store {
  items: string[];
  done: Record<string, string[]>; // day (YYYY-MM-DD) -> ticked items
}

const load = (): Store => {
  try {
    const j = JSON.parse(localStorage.getItem(KEY) ?? "");
    if (Array.isArray(j.items) && j.done && typeof j.done === "object") return j as Store;
  } catch {
    /* nothing saved yet, or unreadable */
  }
  return { items: [], done: {} };
};

const save = (s: Store) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable: the list still works for this visit */
  }
};

/** Daily checklist. You write the items; ticks are kept per day, in this browser only. */
export default function Checklist({ day }: { day: string }) {
  const [s, setS] = useState<Store>(load);
  const [text, setText] = useState("");

  const update = (next: Store) => {
    setS(next);
    save(next);
  };
  const ticked = new Set(s.done[day] ?? []);

  const toggle = (item: string) => {
    const next = new Set(ticked);
    if (next.has(item)) next.delete(item);
    else next.add(item);
    update({ ...s, done: { ...s.done, [day]: [...next] } });
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || s.items.includes(t)) return;
    update({ ...s, items: [...s.items, t] });
    setText("");
  };
  const remove = (item: string) =>
    update({
      items: s.items.filter((i) => i !== item),
      done: Object.fromEntries(Object.entries(s.done).map(([d, l]) => [d, l.filter((i) => i !== item)])),
    });

  const count = s.items.filter((i) => ticked.has(i)).length;
  return (
    <Card
      title="Daily checklist"
      cols={2}
      tag={s.items.length ? `${count} / ${s.items.length}` : undefined}
      source="Saved in this browser"
    >
      {s.items.length === 0 && <p className="muted">No items yet. Add what you want to tick off every day.</p>}
      <ul className="checks">
        {s.items.map((item) => (
          <li key={item}>
            <label className="check">
              <input type="checkbox" checked={ticked.has(item)} onChange={() => toggle(item)} />
              <span>{item}</span>
            </label>
            <button type="button" className="x" aria-label={`Remove ${item}`} onClick={() => remove(item)}>
              ×
            </button>
          </li>
        ))}
      </ul>
      <form className="inline-form" onSubmit={add}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="New item" maxLength={80} aria-label="New checklist item" />
        <button type="submit">Add</button>
      </form>
    </Card>
  );
}
