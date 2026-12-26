import { useState } from "react";
import { api } from "../../api";
import Card from "../../components/Card";
import { todayIso, weekdayDate } from "../../format";
import { addDays } from "../../health";
import { useResource } from "../../hooks";

const SLOTS = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snack" } as const;
type Slot = keyof typeof SLOTS;
type Meal = { id: number; day: string; slot: Slot; title: string; eaten: boolean };
type Recipe = { id: number; name: string };

const gridDays = (month: string) => {
  const first = `${month}-01`;
  const offset = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const [y, m] = month.split("-").map(Number);
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: Math.ceil((offset + length) / 7) * 7 }, (_, i) => addDays(first, i - offset));
};
const shiftMonth = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};

function Month({ month, onUnauthorized }: { month: string; onUnauthorized: () => void }) {
  const days = gridDays(month);
  const meals = useResource<Meal[]>(`/nutrition/meals?from_day=${days[0]}&to_day=${days[days.length - 1]}`, onUnauthorized);
  const recipes = useResource<Recipe[]>("/nutrition/recipes", onUnauthorized);
  const today = todayIso();
  const [selected, setSelected] = useState(today.startsWith(month) ? today : `${month}-01`);
  const [slot, setSlot] = useState<Slot>("lunch");
  const [recipeId, setRecipeId] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const order = Object.keys(SLOTS);
  const of = (day: string) =>
    (meals.data ?? []).filter((m) => m.day === day).sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot));

  const run = async (path: string, method: string, body?: object) => {
    try {
      await api(path, { method, body: body && JSON.stringify(body) });
      setMsg(null);
      await meals.reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error");
    }
  };

  return (
    <>
      {[meals.error, recipes.error, msg].filter(Boolean).map((e, i) => <p key={i} className="error">{e}</p>)}
      <div className="cal meals">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d} className="cal-dow">{d}</span>)}
        {days.map((day) => (
          <button key={day} type="button" aria-pressed={day === selected} onClick={() => setSelected(day)}
            className={`cal-day${day.startsWith(month) ? "" : " out"}${day === today ? " today" : ""}`}>
            <span className="num">{Number(day.slice(8))}</span>
            {of(day).map((m) => (
              <span key={m.id} className={`cal-chip ${m.eaten ? "done" : "planned"}`}>{m.title}</span>
            ))}
          </button>
        ))}
      </div>

      <div className="stack">
        <p><b>{weekdayDate(selected)}</b></p>
        <ul className="list">
          {of(selected).map((m) => (
            <li key={m.id} className="session other">
              <div className="session-head static">
                <label className="check">
                  <input type="checkbox" checked={m.eaten}
                    onChange={() => void run(`/nutrition/meals/${m.id}`, "PATCH", { eaten: !m.eaten })} />
                  <span>{SLOTS[m.slot]}: {m.title}</span>
                </label>
                <button type="button" className="x" aria-label={`Delete ${m.title}`}
                  onClick={() => void run(`/nutrition/meals/${m.id}`, "DELETE")}>×</button>
              </div>
            </li>
          ))}
        </ul>
        <form className="row stack" onSubmit={(e) => {
          e.preventDefault();
          void run("/nutrition/meals", "POST", { day: selected, slot, recipe_id: Number(recipeId) });
        }}>
          <label>
            Meal
            <select value={slot} onChange={(e) => setSlot(e.target.value as Slot)}>
              {Object.entries(SLOTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>
            Recipe
            <select value={recipeId} onChange={(e) => setRecipeId(e.target.value)} required>
              <option value="">Choose a recipe…</option>
              {recipes.data?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
          <button type="submit">Add</button>
        </form>
      </div>
    </>
  );
}

export default function MealCalendar({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [month, setMonth] = useState(todayIso().slice(0, 7));
  return (
    <Card title="Meal calendar" cols={4} tag={month} source="Your recipe library">
      <div className="cal-bar">
        <button type="button" className="ghost" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
        <button type="button" className="ghost" onClick={() => setMonth(todayIso().slice(0, 7))}>This month</button>
        <button type="button" className="ghost" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
      </div>
      <Month key={month} month={month} onUnauthorized={onUnauthorized} />
    </Card>
  );
}
