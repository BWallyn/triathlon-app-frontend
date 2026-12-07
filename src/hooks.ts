import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "./api";

/** Charge une ressource ; déclenche onUnauthorized sur 401. */
export function useResource<T>(path: string, onUnauthorized: () => void) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api<T>(path));
      setError(null);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onUnauthorized();
      setError(e instanceof Error ? e.message : "Erreur inconnue");
    } finally {
      setLoading(false);
    }
  }, [path, onUnauthorized]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, loading, reload };
}
