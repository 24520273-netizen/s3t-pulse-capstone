import { Router } from "express";
import { z } from "zod";
import { dossiers } from "../data/dossiers.js";

const identifierSchema = z.string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);

const text = z.string().trim().min(1);

const responseSchema = z.object({
  simulated: z.literal(true),
  serverTimeMs: z.number().int().nonnegative(),
  dossier: z.object({
    id: identifierSchema,
    playerName: text,
    caseId: text,
    category: text,
    reviewStage: text,
    status: text,
    summary: text,
    evidence: z.array(text)
  })
});

export function createDossierRouter() {
  const router = Router();

  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  router.get("/:id", (req, res) => {
    const parsedId = identifierSchema.safeParse(req.params.id);

    if (!parsedId.success) {
      res.status(400).json({
        error: "Invalid dossier identifier"
      });
      return;
    }

    const dossier = dossiers.find(
      record => record.id === parsedId.data
    );

    if (!dossier) {
      res.status(404).json({
        error: "Dossier not found"
      });
      return;
    }

    const response = responseSchema.parse({
      simulated: true,
      dossier,
      serverTimeMs: Date.now()
    });

    res.json(response);
  });

  return router;
}
