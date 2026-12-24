import {
  lstat,
  realpath,
  readFile
} from "node:fs/promises";

import {
  join,
  relative,
  isAbsolute,
  sep
} from "node:path";

export const APPROVED_FILES = [
  "index.html",
  "styles.css",
  "app.js",
  "assets/logo.svg",
  "apps/web/index.html"
] as const;

const MAX_FILE_SIZE = 256 * 1024;

export class SourceAccessError extends Error {
  constructor(
    message: string,
    public readonly reason: "denied" | "missing"
  ) {
    super(message);
    this.name = "SourceAccessError";
  }
}

export async function resolveApprovedPath(
  demoRoot: string,
  path: string
): Promise<string> {
  if (!APPROVED_FILES.some(file => file === path)) {
    throw new SourceAccessError(
      "Path not allowed",
      "denied"
    );
  }

  try {
    const root = await realpath(demoRoot);
    let current = root;

    for (const part of path.split("/")) {
      current = join(current, part);

      const info = await lstat(current);

      if (info.isSymbolicLink()) {
        throw new SourceAccessError(
          "Symbolic links and junctions are forbidden",
          "denied"
        );
      }
    }

    const target = await realpath(current);
    const rel = relative(root, target);

    if (
      rel === ".." ||
      rel.startsWith(`..${sep}`) ||
      isAbsolute(rel)
    ) {
      throw new SourceAccessError(
        "Path escapes allowed root",
        "denied"
      );
    }

    const info = await lstat(target);

    if (
      !info.isFile() ||
      info.nlink > 1 ||
      info.size > MAX_FILE_SIZE
    ) {
      throw new SourceAccessError(
        "File access denied",
        "denied"
      );
    }

    return target;
  } catch (error) {
    if (error instanceof SourceAccessError) {
      throw error;
    }

    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new SourceAccessError(
        "Source file not found",
        "missing"
      );
    }

    throw new SourceAccessError(
      "Source access denied",
      "denied"
    );
  }
}

export async function readApprovedSource(
  demoRoot: string,
  path: string
): Promise<string> {
  const target = await resolveApprovedPath(
    demoRoot,
    path
  );

  return readFile(target, "utf8");
}

export async function listApprovedFiles(
  demoRoot: string
): Promise<string[]> {
  const files: string[] = [];

  for (const path of APPROVED_FILES) {
    try {
      await resolveApprovedPath(demoRoot, path);
      files.push(path);
    } catch (error) {
      if (!(error instanceof SourceAccessError)) {
        throw error;
      }
    }
  }

  return files.sort();
}
