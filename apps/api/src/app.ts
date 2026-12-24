import express from "express";
import { installWebRoutes } from "./web-hosting.js";
import { createFootballRouter } from "./routes/football.js";
import type { FootballStore } from "./football.js";
import { createEndorsementRouter } from "./routes/endorsements.js";
import type { EndorsementStore } from "./endorsements.js";
import { createReelsRouter } from "./routes/reels.js";
import type { ReelStore } from "./reels.js";
import { createAppealRouter } from "./routes/appeals.js";
import type { AppealStore } from "./appeals.js";
import { createDossierRouter } from "./routes/dossiers.js";
import type {
  Request,
  ErrorRequestHandler
} from "express";

import { randomUUID, createHash } from "node:crypto";
import { z } from "zod";

import {
  MAX_FILE_SIZE,
  CLOUDINARY_SIGNATURE_TTL,
  UPLOAD_TICKET_TTL
} from "./media.js";

import type {
  AppDependencies,
  ImageType
} from "./media.js";

import type { CloudinaryPort } from "./cloudinary.js";
import type { PostRecord } from "./media.js";

type RuntimeDependencies = AppDependencies & {
  cloudinary: CloudinaryPort;
  liveStatus?: () => {
    healthy: boolean;
    delivered: number;
    failed: number;
  };
  football?: FootballStore;
  endorsements?: EndorsementStore;
  reels?: ReelStore;
  appeals?: AppealStore;
  publishPostCreated?: (post: PostRecord) => Promise<void>;
};

class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

const signSchema = z.object({
  contentType: z.enum([
    "image/jpeg",
    "image/png",
    "image/webp"
  ]),
  size: z.number().int().positive().max(MAX_FILE_SIZE)
}).strict();

function matchesMagicBytes(
  bytes: Uint8Array,
  contentType: ImageType
): boolean {
  const startsWith = (signature: number[]) =>
    signature.every((value, index) => bytes[index] === value);

  switch (contentType) {
    case "image/jpeg":
      return startsWith([255, 216, 255]);

    case "image/png":
      return startsWith([
        137, 80, 78, 71, 13, 10, 26, 10
      ]);

    case "image/webp":
      return (
        bytes.length >= 12 &&
        Buffer.from(bytes.slice(0, 4)).toString("ascii") === "RIFF" &&
        Buffer.from(bytes.slice(8, 12)).toString("ascii") === "WEBP"
      );
  }
}

async function authenticate(
  req: Request,
  deps: RuntimeDependencies
): Promise<string> {
  const authorization = req.get("Authorization");
  const match = authorization?.match(/^Bearer ([^\s]+)$/i);

  if (!match) {
    throw new HttpError(401, "Authentication required");
  }

  try {
    const uid = await deps.verifyToken(match[1]);

    if (!uid) {
      throw new Error("Missing user ID");
    }

    return uid;
  } catch {
    throw new HttpError(401, "Invalid authentication token");
  }
}

export function createApp(
  deps: RuntimeDependencies,
  options: { webRoot?: string } = {}
) {
  const app = express();

  async function broadcastPost(post: PostRecord) {
    try {
      await deps.publishPostCreated?.(post);
    } catch {
      console.error("Realtime post delivery failed");
    }
  }

  app.disable("x-powered-by");

  app.use(express.json({
    limit: "16kb",
    strict: true
  }));

  app.get("/api/live", (_req, res) => {
    const status = deps.liveStatus?.();

    if (!status) {
      res.status(503).json({ healthy: false });
      return;
    }

    res.status(status.healthy ? 200 : 503).json(status);
  });

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/v2/dossiers", createDossierRouter());

  app.use("/api/v2", createAppealRouter(req => authenticate(req, deps), deps.appeals));

  app.use("/api/v2/reels", createReelsRouter(deps.reels));

  app.use("/api/v2", createEndorsementRouter(req => authenticate(req, deps), deps.endorsements));

  app.use("/api/v2/football", createFootballRouter(deps.football, req => authenticate(req, deps)));

  // Request a signed upload URL.
  app.post("/api/v2/media/sign", async (req, res) => {
    const authorUid = await authenticate(req, deps);
    const { contentType, size } = signSchema.parse(req.body);

    const uploadId = randomUUID();

    const ownerKey = createHash("sha256")
      .update(authorUid)
      .digest("hex");

    const publicId =
      `s3t-pulse/${ownerKey}/${uploadId}`;

    const signed = deps.cloudinary.sign(
      publicId,
      contentType
    );

    await deps.tickets.create({
      uploadId,
      authorUid,
      stagingKey: publicId,
      deliveryKey: publicId,
      mediaUrl: `urn:cloudinary:${publicId}`,
      contentType,
      size,
      expiresAt: Date.now() + UPLOAD_TICKET_TTL * 1000
    });

    res.status(200).json({
      uploadId,
      ...signed,
      signatureExpiresIn: CLOUDINARY_SIGNATURE_TTL,
      ticketExpiresIn: UPLOAD_TICKET_TTL
    });
  });

  // Verify uploaded media and create a post.
  app.post("/api/v2/posts", async (req, res) => {
    const authorUid = await authenticate(req, deps);
    const input = z.object({
      uploadId: z.string().uuid(),
      caption: z.string().trim().max(500)
    }).strict().parse(req.body);

    const ticket = await deps.tickets.claim(
      input.uploadId,
      authorUid
    );

    if (!ticket) {
      throw new HttpError(
        403,
        "Invalid, expired or consumed upload ticket"
      );
    }

    const image = await deps.cloudinary.verify(ticket);

    if (
      !image ||
      !matchesMagicBytes(image.prefix, ticket.contentType)
    ) {
      throw new HttpError(422, "Invalid uploaded image");
    }

    const post = await deps.posts.create({
      authorUid,
      mediaUrl: image.mediaUrl,
      caption: input.caption
    });

    await broadcastPost(post);
    res.status(201).json(post);
  });

  // Return feed metadata.
  app.get("/api/v2/posts", async (_req, res) => {
    const posts = await deps.posts.list();
    res.json(posts);
  });

  if (options.webRoot !== undefined) {
    installWebRoutes(app, options.webRoot);
  }

  app.use((_req, res) => {
    res.status(404).json({
      error: "Route not found"
    });
  });

  // Centralized error handling.
  const errorHandler: ErrorRequestHandler = (
    error: unknown,
    _req,
    res,
    next
  ) => {
    if (res.headersSent) {
      next(error);
      return;
    }

    if (error instanceof HttpError) {
      res.status(error.status).json({
        error: error.message
      });
      return;
    }

    if (error instanceof z.ZodError) {
      res.status(400).json({
        error: "Invalid request metadata"
      });
      return;
    }

    if (typeof error === "object" && error !== null) {
      const details = error as {
        type?: string;
        name?: string;
        $metadata?: {
          httpStatusCode?: number;
        };
      };

      if (details.type === "entity.too.large") {
        res.status(413).json({
          error: "Request body is too large"
        });
        return;
      }

      if (details.type === "entity.parse.failed") {
        res.status(400).json({
          error: "Malformed JSON"
        });
        return;
      }

      if (
        details.name === "NoSuchKey" ||
        details.name === "NotFound" ||
        details.$metadata?.httpStatusCode === 404
      ) {
        res.status(422).json({
          error: "Uploaded media was not found"
        });
        return;
      }
    }

    res.status(500).json({
      error: "Internal server error"
    });
  };

  app.use(errorHandler);

  return app;
}
