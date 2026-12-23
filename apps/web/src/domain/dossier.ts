import { z } from "zod";

const text = z.string().trim().min(1);

export const dossierSchema = z.object({
  id: text,
  playerName: text,
  caseId: text,
  category: text,
  reviewStage: text,
  status: text,
  summary: text,
  evidence: z.array(text)
});

export const dossierResponseSchema = z.object({
  dossier: dossierSchema,
  serverTimeMs: z.number().int().nonnegative()
});

export type Dossier = z.infer<typeof dossierSchema>;
