import {
  dossierResponseSchema
} from "../domain/dossier";
import type { Dossier } from "../domain/dossier";

export class DossierApiError extends Error {
  constructor(public readonly status: number) {
    super("Dossier request failed");
    this.name = "DossierApiError";
  }
}

export async function fetchDossier(
  id: string,
  signal: AbortSignal
): Promise<Dossier> {
  const response = await fetch(
    `/api/v2/dossiers/${encodeURIComponent(id)}`,
    {
      signal,
      headers: {
        Accept: "application/json"
      }
    }
  );

  if (!response.ok) {
    throw new DossierApiError(response.status);
  }

  let body: unknown;

  try {
    body = await response.json();
  } catch (error: unknown) {
    if (signal.aborted) {
      throw error;
    }

    throw new Error("Invalid dossier response");
  }

  const parsed = dossierResponseSchema.safeParse(body);

  if (!parsed.success || parsed.data.dossier.id !== id) {
    throw new Error("Invalid dossier response");
  }

  return parsed.data.dossier;
}
