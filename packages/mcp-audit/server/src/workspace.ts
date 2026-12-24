import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function capstoneRoot(): string {
  let directory = dirname(fileURLToPath(import.meta.url));
  for (;;) {
    const manifest = resolve(directory, "package.json");
    if (existsSync(manifest)) {
      const parsed: unknown = JSON.parse(readFileSync(manifest, "utf8"));
      if (typeof parsed === "object" && parsed !== null && "name" in parsed && parsed.name === "s3t-pulse-capstone") return realpathSync(directory);
    }
    const parent = dirname(directory);
    if (parent === directory) throw new Error("Capstone workspace not found");
    directory = parent;
  }
}

export function configuredWorkspace(): string {
  const root = resolve(process.env.MCP_WORKSPACE_ROOT || capstoneRoot());
  const info = lstatSync(root);
  if (!info.isDirectory() || info.isSymbolicLink()) throw new Error("Invalid MCP workspace");
  return realpathSync(root);
}

export function configuredAuditOrigin(): string {
  const input = process.env.MCP_AUDIT_ORIGIN || "http://127.0.0.1:5173";
  const origin = new URL(input);
  if (origin.protocol !== "http:" || origin.hostname !== "127.0.0.1" || !origin.port || origin.username || origin.password || input !== origin.origin) throw new Error("Invalid MCP audit origin");
  return origin.origin;
}
