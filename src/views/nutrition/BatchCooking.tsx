
import { useState } from "react";
import { api, ApiError } from "../../api";
import Card from "../../components/Card";
import { useResource } from "../../hooks";

type Recipe = {
  id: number;
  name: string;
  servings: number;
};

type Batch = {
  id: number;
  recipe_id: number | null;
  name: string;
  quantity_prepared: number;
  quantity_remaining: number;
  unit: "portion" | "g" | "ml";
  prepared_on: string;
  expires_on: string | null;
  notes: string | null;
};

export default function BatchCooking({
  onUnauthorized,
}: {
  onUnauthorized: () => void;
}) {
  const { data: recipes, error: recipeError } =
    useResource<Recipe[]>("/nutrition/recipes", onUnauthorized);

  const {
    data: batches,
    error: batchError,
    loading,
    reload,
  } = useResource<Batch[]>("/nutrition/batches", onUnauthorized);

  const [recipeId, setRecipeId] = useState("");
  const [quantity, setQuantity] = useState("4");
  const [preparedOn, setPreparedOn] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [expiresOn, setExpiresOn] = useState("");
  const [notes, setNotes] = useState("");
  const [consumeValues, setConsumeValues] = useState<Record<number, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const createBatch = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);

    if (!recipeId) {
      setMessage("Choose a recipe.");
      return;
    }

    if (Number(quantity) <= 0) {
      setMessage("Quantity must be greater than zero.");
      return;
    }

    setSaving(true);
    try {
      await api("/nutrition/batches", {
        method: "POST",
        body: JSON.stringify({
          recipe_id: Number(recipeId),
          quantity_prepared: Number(quantity),
          unit: "portion",
          prepared_on: preparedOn,
          expires_on: expiresOn || null,
          notes: notes || null,
        }),
      });

      setQuantity("4");
      setExpiresOn("");
      setNotes("");
      setMessage("Batch created.");
      await reload();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onUnauthorized();
      setMessage(e instanceof Error ? e.message : "Unable to create batch.");
    } finally {
      setSaving(false);
    }
  };

  const consume = async (batch: Batch) => {
    const amount = Number(consumeValues[batch.id] ?? "1");
    if (!Number.isFinite(amount) || amount <= 0) {
      setMessage("Enter a valid quantity to consume.");
      return;
    }
    if (amount > batch.quantity_remaining) {
      setMessage("You cannot consume more than the remaining quantity.");
      return;
    }

    setMessage(null);
    try {
      await api(`/nutrition/batches/${batch.id}/consume`, {
        method: "POST",
        body: JSON.stringify({ quantity: amount }),
      });
      setConsumeValues((current) => ({ ...current, [batch.id]: "1" }));
      setMessage(`${amount} ${batch.unit} consumed.`);
      await reload();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onUnauthorized();
      setMessage(e instanceof Error ? e.message : "Unable to record consumption.");
    }
  };

  const activeBatches = batches?.filter((batch) => batch.quantity_remaining > 0) ?? [];
  const emptyBatches = batches?.filter((batch) => batch.quantity_remaining <= 0) ?? [];

  return (
    <>
      <Card title="Your prepared batches" cols={2} source="Batch cooking inventory">
        {recipeError && <p className="error">{recipeError}</p>}
        {batchError && <p className="error">{batchError}</p>}
        {loading && <p className="muted">Loading batches…</p>}

        {!loading && activeBatches.length === 0 && (
          <p className="muted">No active batch. Prepare your first recipe below.</p>
        )}

        <ul className="list stack">
          {activeBatches.map((batch) => {
            const percent = batch.quantity_prepared > 0
              ? Math.max(0, Math.min(100, (batch.quantity_remaining / batch.quantity_prepared) * 100))
              : 0;

            return (
              <li className="session other batch-item" key={batch.id}>
                <div className="session-head static">
                  <strong>{batch.name}</strong>
                  <span className="tag">
                    {batch.quantity_remaining} / {batch.quantity_prepared} {batch.unit}
                  </span>
                </div>

                <div className="batch-progress" aria-label={`${Math.round(percent)} percent remaining`}>
                  <span style={{ width: `${percent}%` }} />
                </div>

                <p className="session-meta">
                  Prepared: {batch.prepared_on}
                  {batch.expires_on ? ` · Expires: ${batch.expires_on}` : ""}
                </p>

                {batch.notes && <p className="session-meta">{batch.notes}</p>}

                <div className="inline-form">
                  <input
                    type="number"
                    min="0.001"
                    max={batch.quantity_remaining}
                    step="any"
                    aria-label={`Quantity to consume from ${batch.name}`}
                    value={consumeValues[batch.id] ?? "1"}
                    onChange={(e) =>
                      setConsumeValues((current) => ({
                        ...current,
                        [batch.id]: e.target.value,
                      }))
                    }
                  />
                  <button type="button" onClick={() => void consume(batch)}>
                    Consume
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        {emptyBatches.length > 0 && (
          <details className="stack">
            <summary className="muted">
              Completed batches ({emptyBatches.length})
            </summary>
            <ul className="list stack">
              {emptyBatches.map((batch) => (
                <li className="session other" key={batch.id}>
                  <span>{batch.name}</span>
                  <span className="session-meta">Fully consumed</span>
                </li>
              ))}
            </ul>
          </details>
        )}
        {message && <p className="muted">{message}</p>}
      </Card>

      <Card title="Prepare a new batch" cols={2} source="Create stock from a saved recipe">
        <form onSubmit={createBatch}>
          <label>
            Recipe
            <select
              value={recipeId}
              onChange={(e) => setRecipeId(e.target.value)}
              required
            >
              <option value="">Choose a recipe…</option>
              {recipes?.map((recipe) => (
                <option key={recipe.id} value={recipe.id}>
                  {recipe.name} ({recipe.servings} servings per recipe)
                </option>
              ))}
            </select>
          </label>

          <label>
            Portions prepared
            <input
              type="number"
              min="1"
              step="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
            />
          </label>

          <div className="row">
            <label>
              Prepared on
              <input
                type="date"
                value={preparedOn}
                onChange={(e) => setPreparedOn(e.target.value)}
                required
              />
            </label>
            <label>
              Use by (optional)
              <input
                type="date"
                min={preparedOn}
                value={expiresOn}
                onChange={(e) => setExpiresOn(e.target.value)}
              />
            </label>
          </div>

          <label>
            Notes
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Storage location, freezing, etc."
              rows={3}
            />
          </label>

          {recipes?.length === 0 && (
            <p className="muted">Create a recipe before preparing a batch.</p>
          )}

          <button type="submit" disabled={saving || !recipes?.length}>
            {saving ? "Preparing…" : "Create batch"}
          </button>
        </form>
      </Card>
    </>
  );
}
