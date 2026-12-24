import { deferEffectResource } from "./deferEffectResource";
import { useCallback, useEffect, useState } from "react";
import type {
  InvalidationSubscriber
} from "../services/live";

interface Result<T> {
  attempt: number;
  status: "success" | "error";
  data: T | null;
  stale: boolean;
}

export function useLiveResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  subscribe?: InvalidationSubscriber
) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let running = false;
    let pending = false;

    async function refresh() {
      pending = true;

      if (running) return;
      running = true;

      try {
        while (pending && active) {
          pending = false;

          try {
            const data = await load(controller.signal);

            if (active) {
              setResult({
                attempt,
                status: "success",
                data,
                stale: false
              });
            }
          } catch {
            if (active) {
              setResult(previous =>
                previous?.attempt === attempt &&
                previous.status === "success"
                  ? { ...previous, stale: true }
                  : {
                      attempt,
                      status: "error",
                      data: null,
                      stale: true
                    }
              );
            }
          }
        }
      } finally {
        running = false;
      }
    }

    const requestRefresh = () => { void refresh(); };

    // Subscribe before loading the initial snapshot.
    const startSubscription = subscribe;

    const unsubscribe = startSubscription
      ? deferEffectResource(
          () => startSubscription(requestRefresh)
        )
      : undefined;

    window.addEventListener("focus", requestRefresh);
    void refresh();

    return () => {
      active = false;
      controller.abort();
      unsubscribe?.();
      window.removeEventListener("focus", requestRefresh);
    };
  }, [attempt, load, subscribe]);

  const retry = useCallback(() => {
    setAttempt(previous => previous + 1);
  }, []);

  const current = result?.attempt === attempt ? result : null;

  return {
    status: current?.status ?? "loading",
    data: current?.data ?? null,
    stale: current?.stale ?? false,
    retry
  };
}
