import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { isSupportedMongoConnection } from "./mongo-policy.js";

const common = z.object({
  HOST: z.enum(["127.0.0.1", "0.0.0.0"])
    .default("127.0.0.1"),

  SERVE_WEB: z.enum(["true", "false"])
    .default("false")
    .transform(value => value === "true"),

  PORT: z.coerce.number()
    .int()
    .min(1)
    .max(65535)
    .default(3001),

  MONGODB_URI: z.string()
    .refine(isSupportedMongoConnection),

  FIREBASE_PROJECT_ID: z.string().min(1),

  PUSHER_APP_ID: z.string().trim().optional(),
  PUSHER_KEY: z.string().trim().optional(),
  PUSHER_SECRET: z.string().trim().optional(),
  PUSHER_CLUSTER: z.string().trim().optional()
});

const envSchema = common.extend({
  STORAGE_MODE: z.literal("cloudinary").default("cloudinary"),
  CLOUDINARY_CLOUD_NAME: z.string().regex(/^[a-zA-Z0-9_-]+$/),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1)
});
export function loadConfig() {
  dotenv.config({
    path: fileURLToPath(new URL("../.env", import.meta.url))
  });

  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const fields = result.error.issues
      .map(issue => issue.path.join("."))
      .join(", ");

    throw new Error(
      `Invalid backend configuration: ${fields}`
    );
  }

  return result.data;
}
