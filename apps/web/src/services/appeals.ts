import { z } from "zod";
import { appealSchema } from "../domain/appeal";
import type { AppealReceipt, AppealSubmitter } from "../context/AppealFormContext";
const responseSchema = z.strictObject({
  appeal: z.strictObject({ id: z.string().uuid(), status: z.literal("submitted") })
});

export async function submitDossierAppeal(
  values: Parameters<AppealSubmitter>[0],
  signal: AbortSignal,
  getToken: () => Promise<string>
): Promise<AppealReceipt> {
  const { clientRequestId, ...draft } = values;
  const input = appealSchema.parse(draft);
  z.string().uuid().parse(clientRequestId);
  const token = await getToken();
  if (!token.trim()) throw new Error("Authentication required");
  signal.throwIfAborted();
  const response = await fetch(`/api/v2/dossiers/${encodeURIComponent(input.dossierId)}/appeals`, {
    method: "POST", signal,
    headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ ...input, clientRequestId })
  });
  if (!response.ok) throw new Error("Appeal request failed");
  const body: unknown = await response.json();
  return responseSchema.parse(body).appeal;
}
