import { Router } from "express";
import type { Request } from "express";
import { z } from "zod";
import { appealRequestSchema, appealResponseSchema } from "../appeal-contract.js";
import type { AppealStore } from "../appeals.js";
import { dossiers } from "../data/dossiers.js";

export function createAppealRouter(
  authenticate: (request: Request) => Promise<string>,
  store?: AppealStore
) {
  const router = Router();
  router.post("/dossiers/:id/appeals", async (req, res) => {
    const authorUid = await authenticate(req);
    const id = z.string().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/).parse(req.params.id);
    const input = appealRequestSchema.parse(req.body);
    if (input.dossierId !== id) {
      res.status(400).json({ error: "Dossier identifier mismatch" }); return;
    }
    if (!dossiers.some(dossier => dossier.id === id)) {
      res.status(404).json({ error: "Dossier not found" }); return;
    }
    if (!store) {
      res.status(503).json({ error: "Appeal storage unavailable" }); return;
    }
    const result = await store.create(authorUid, input);
    if (result.kind === "conflict") {
      res.status(409).json({ error: "Conflicting duplicate request" }); return;
    }
    const response = appealResponseSchema.parse({ appeal: result.appeal });
    res.set("Cache-Control", "no-store");
    res.status(result.kind === "created" ? 201 : 200).json(response);
  });
  return router;
}
