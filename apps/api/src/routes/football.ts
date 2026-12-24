import { Router } from "express";
import type { Request } from "express";
import { z } from "zod";
import {
  dashboardEventSchema,
  footballResponseSchema
} from "@s3t-pulse/football";
import {
  createDemoFootballStore,
  FootballRequestError
} from "../football.js";
import type { FootballStore } from "../football.js";

export function createFootballRouter(
  store: FootballStore = createDemoFootballStore(),
  authenticate: (req: Request) => Promise<string> = async () => {
    throw new FootballRequestError(401, "Authentication required");
  }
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

  router.post("/events", async (req, res, next) => {
    try {
      const actorUid = await authenticate(req);
      const event = dashboardEventSchema.parse(req.body);

      if (!store.apply) {
        throw new FootballRequestError(
          503,
          "Persistent football storage unavailable"
        );
      }

      const result = await store.apply(event, actorUid);

      const response = footballResponseSchema.parse({
        simulated: true,
        dashboard: result.dashboard
      });

      res.set("Cache-Control", "no-store");
      res.status(result.duplicate ? 200 : 201).json({
        ...response,
        duplicate: result.duplicate
      });
    } catch (error: unknown) {
      if (error instanceof FootballRequestError) {
        res.status(error.status).json({ error: error.message });
        return;
      }

      if (error instanceof z.ZodError) {
        res.status(400).json({ error: "Invalid football event" });
        return;
      }

      next(error);
    }
  });

  return router;
}
