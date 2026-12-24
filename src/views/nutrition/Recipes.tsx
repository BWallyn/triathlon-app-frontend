
import { useState } from "react";
import { api, ApiError } from "../../api";
import Card from "../../components/Card";
import { useResource } from "../../hooks";

type Food = {
  id: number;
  name: string;
  unit_type: "g" | "ml";
};

type Ingredient = {
  food_item_id: number;
  quantity: string;
  food: Food;
};

type RecipeIngredient = {
  food_item_id: number;
  quantity: number;
  food?: { id: number; name: string; unit_type: "g" | "ml" };
  food_name?: string;
};

type Recipe = {
  id: number;
  name: string;
  description: string | null;
  instructions: string | null;
  servings: number;
  ingredients: RecipeIngredient[];
};

export default function Recipes({ onUnauthorized }: { onUnauthorized: () => void }) {
  const { data: recipes, error, loading, reload } =
    useResource<Recipe[]>("/nutrition/recipes", onUnauthorized);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [servings, setServings] = useState("2");
  const [foodQuery, setFoodQuery] = useState("");
  const [foodResults, setFoodResults] = useState<Food[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const searchFoods = async (value: string) => {
    setFoodQuery(value);
    if (value.trim().length < 2) {
      setFoodResults([]);
      return;
    }

    try {
      const result = await api<Food[]>(
        `/nutrition/foods?q=${encodeURIComponent(value)}&limit=30`,
      );
      setFoodResults(result);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onUnauthorized();
      setMessage(e instanceof Error ? e.message : "Food search failed.");
    }
  };

  const addIngredient = (food: Food) => {
    if (ingredients.some((item) => item.food_item_id === food.id)) return;

    setIngredients((current) => [
      ...current,
      { food_item_id: food.id, quantity: "", food },
    ]);
    setFoodQuery("");
    setFoodResults([]);
  };

  const updateQuantity = (foodId: number, quantity: string) => {
    setIngredients((current) =>
      current.map((item) =>
        item.food_item_id === foodId ? { ...item, quantity } : item,
      ),
    );
  };

  const removeIngredient = (foodId: number) => {
    setIngredients((current) =>
      current.filter((item) => item.food_item_id !== foodId),
    );
  };


  const saveRecipe = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);

    if (ingredients.length === 0) {
      setMessage("Add at least one ingredient.");
      return;
    }

    if (ingredients.some((item) => !item.quantity || Number(item.quantity) <= 0)) {
      setMessage("Enter a valid quantity for every ingredient.");
      return;
    }

    setSaving(true);
    try {
      await api("/nutrition/recipes", {
        method: "POST",
        body: JSON.stringify({
          name,
          description: description || null,
          instructions: instructions || null,
          servings: Number(servings),
          ingredients: ingredients.map((item) => ({
            food_item_id: item.food_item_id,
            quantity: Number(item.quantity.replace(",", ".")),
          })),
        }),
      });

      setName("");
      setDescription("");
      setInstructions("");
      setServings("2");
      setIngredients([]);
      setMessage("Recipe saved.");
      await reload();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onUnauthorized();
      setMessage(e instanceof Error ? e.message : "Unable to save recipe.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Card title="Your recipes" cols={2} source="Your recipe library">
        {error && <p className="error">{error}</p>}
        {loading && <p className="muted">Loading recipes…</p>}
        {!loading && recipes?.length === 0 && (
          <p className="muted">No recipes yet. Create your first one.</p>
        )}

        <ul className="list stack">
          {recipes?.map((recipe) => (
            <li className="session other" key={recipe.id}>
              <div className="session-head static">
                <span>{recipe.name}</span>
                <span className="tag">{recipe.servings} servings</span>
              </div>
              {recipe.description && (
                <p className="session-meta">{recipe.description}</p>
              )}
              <p className="session-meta">
                {recipe.ingredients?.length ?? 0} ingredients
              </p>
              {recipe.ingredients?.length > 0 && (
                <ul className="kv">
                  {recipe.ingredients.map((item, index) => (
                    <li key={`${recipe.id}-${item.food_item_id}-${index}`}>
                      <span>
                        {item.food?.name ?? item.food_name ?? `Food #${item.food_item_id}`}
                      </span>
                      <span className="num">{item.quantity}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Create a recipe" cols={2} source="Ingredients from your food library">
        <form onSubmit={saveRecipe}>
          <label>
            Recipe name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Chicken and rice"
              required
            />
          </label>

          <label>
            Description
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="A short description"
            />
          </label>

          <label>
            Number of servings
            <input
              type="number"
              min="1"
              max="100"
              value={servings}
              onChange={(e) => setServings(e.target.value)}
              required
            />
          </label>

          <label>
            Instructions
            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Preparation steps…"
              rows={4}
            />
          </label>

          <label>
            Find an ingredient
            <input
              value={foodQuery}
              onChange={(e) => void searchFoods(e.target.value)}
              placeholder="Search your Ciqual food database…"
            />
          </label>

          {foodResults.length > 0 && (
            <ul className="list ingredient-results">
              {foodResults.map((food) => (
                <li key={food.id}>
                  <button
                    type="button"
                    className="ghost ingredient-result"
                    onClick={() => addIngredient(food)}
                  >
                    <span>{food.name}</span>
                    <span className="muted">Add +</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <h4 className="subheading">Ingredients ({ingredients.length})</h4>
          {ingredients.length === 0 && (
            <p className="muted">Search and add ingredients above.</p>
          )}

          <ul className="list">
            {ingredients.map((item) => {
              return (
                <li className="ingredient-row" key={item.food_item_id}>
                  <span>{item.food.name}</span>
                  <input
                    type="number"
                    min="0.001"
                    step="any"
                    placeholder="Quantity (g/ml)"
                    value={item.quantity}
                    onChange={(e) => updateQuantity(item.food_item_id, e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="x"
                    aria-label="Remove ingredient"
                    onClick={() => removeIngredient(item.food_item_id)}
                  >
                    ×
                  </button>
                </li>
              );
            })}
          </ul>

          {message && <p className="muted">{message}</p>}
          <button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save recipe"}
          </button>
        </form>
      </Card>
    </>
  );
}
