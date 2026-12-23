import { Router } from "express";
import type { Request, RequestHandler } from "express";
import { z } from "zod";
import { reelSchema } from "../reel-contract.js";
import { EndorsementError } from "../endorsements.js";
import type { EndorsementStore } from "../endorsements.js";

const identifier = z.string().regex(/^[a-fA-F0-9]{24}$/);
const emptyBody = z.strictObject({});
const responseSchema = z.strictObject({
  reel: reelSchema
});

export function createEndorsementRouter(
  authenticate: (req: Request) => Promise<string>,
  store?: EndorsementStore
) {
  const router = Router();

  const handle: RequestHandler = async (req, res, next) => {
    try {
      const uid = await authenticate(req);
      const id = identifier.parse(req.params.id);

      emptyBody.parse(req.body ?? {});

      if (!store) {
        res.status(503).json({
          error: "Endorsement storage unavailable"
        });
        return;
      }

      const response = responseSchema.parse({
        reel: await store.endorse(id, uid)
      });

      res.set("Cache-Control", "no-store");
      res.json(response);
    } catch (error: unknown) {
      if (error instanceof EndorsementError) {
        res.status(error.status).json({
          error: error.message
        });
        return;
      }

      next(error);
    }
  };

  router.patch("/reels/:id/endorse", handle);
  router.post("/reels/:id/signatures", handle);

  return router;
}
