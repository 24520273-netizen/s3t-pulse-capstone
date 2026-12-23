import { useCallback, useEffect, useState } from "react";
import type { Reel } from "../domain/reel";
import { fetchReels } from "../services/reels";

interface Result {
  attempt: number;
  status: "success" | "error";
  reels: Reel[];
}

export function useReels() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchReels(controller.signal)
      .then(reels => {
        if (!controller.signal.aborted) {
          setResult({ attempt, status: "success", reels });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setResult({ attempt, status: "error", reels: [] });
        }
      });

    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setAttempt(previous => previous + 1);
  }, []);

  if (result?.attempt !== attempt) {
    return {
      status: "loading" as const,
      reels: [],
      retry
    };
  }

  return {
    status: result.status,
    reels: result.reels,
    retry
  };
}
