import { Router } from "express";
import { footballResponseSchema } from "@s3t-pulse/football";
import { createDemoFootballStore } from "../football.js";
import type { FootballStore } from "../football.js";

export function createFootballRouter(
  store: FootballStore = createDemoFootballStore()
) {
  const router = Router();

  router.get("/", async (_req, res) => {
    const response = footballResponseSchema.parse({
      simulated: true,
      dashboard: await store.read()
    });

    res.set("Cache-Control", "no-store");
    res.json(response);
  });

  return router;
}
