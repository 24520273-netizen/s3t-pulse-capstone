import { useCallback, useEffect, useState } from "react";
import type { Dossier } from "../domain/dossier";
import {
  DossierApiError,
  fetchDossier
} from "../services/dossiers";

export interface DossierResult {
  status: "loading" | "success" | "not-found" | "error";
  dossier: Dossier | null;
  error: string;
  retry: () => void;
}

type StoredResult = Omit<DossierResult, "retry"> & {
  id: string;
  attempt: number;
};

export function useDossier(id: string): DossierResult {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<StoredResult | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchDossier(id, controller.signal)
      .then(dossier => {
        if (controller.signal.aborted) return;

        setResult({
          id,
          attempt,
          status: "success",
          dossier,
          error: ""
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;

        const notFound =
          error instanceof DossierApiError &&
          error.status === 404;

        setResult({
          id,
          attempt,
          status: notFound ? "not-found" : "error",
          dossier: null,
          error: notFound ? "" : "Unable to load dossier."
        });
      });

    return () => controller.abort();
  }, [id, attempt]);

  const retry = useCallback(() => {
    setAttempt(previous => previous + 1);
  }, []);

  if (result?.id !== id || result.attempt !== attempt) {
    return {
      status: "loading",
      dossier: null,
      error: "",
      retry
    };
  }

  return {
    status: result.status,
    dossier: result.dossier,
    error: result.error,
    retry
  };
}
