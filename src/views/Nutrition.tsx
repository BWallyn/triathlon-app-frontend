import { useState } from "react";
import Head from "../components/Head";
import Foods from "./nutrition/Foods";
import Recipes from "./nutrition/Recipes";
import BatchCooking from "./nutrition/BatchCooking";
import MealCalendar from "./nutrition/MealCalendar";

type Section = "foods" | "recipes" | "batches" | "meals";

const SECTIONS: { id: Section; label: string }[] = [
  { id: "meals", label: "Calendar" },
  { id: "foods", label: "Foods" },
  { id: "recipes", label: "Recipes" },
  { id: "batches", label: "Batch cooking" },
];

export default function Nutrition({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [section, setSection] = useState<Section>("foods");

  return (
    <>
      <Head first="Nutrition." second="Food, recipes and batch cooking." />

      <div className="nutrition-tabs" role="tablist" aria-label="Nutrition sections">
        {SECTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={section === item.id}
            className={section === item.id ? "active" : "ghost"}
            onClick={() => setSection(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid">
        {section === "meals" && <MealCalendar onUnauthorized={onUnauthorized} />}
        {section === "foods" && <Foods onUnauthorized={onUnauthorized} />}
        {section === "recipes" && <Recipes onUnauthorized={onUnauthorized} />}
        {section === "batches" && <BatchCooking onUnauthorized={onUnauthorized} />}
      </div>
    </>
  );
}
