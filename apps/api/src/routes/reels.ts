import { Router } from "express";
import { reelsResponseSchema } from "../reel-contract.js";
import type { ReelStore } from "../reels.js";

export function createReelsRouter(store?: ReelStore) {
  const router = Router();

  router.get("/", async (_req, res) => {
    res.set("Cache-Control", "no-store");

    if (!store) {
      res.status(503).json({
        error: "Reels storage unavailable"
      });
      return;
    }

    const response = reelsResponseSchema.parse({
      simulated: true,
      reels: await store.list()
    });

    res.json(response);
  });

  return router;
}
