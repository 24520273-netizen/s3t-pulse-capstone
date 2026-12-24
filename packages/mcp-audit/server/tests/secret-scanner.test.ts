import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach
} from "vitest";

import {
  mkdtemp,
  writeFile,
  link,
  rm
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";
import { scanSecrets } from "../src/tools/secret-scanner.js";

let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "hw2-scanner-"));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("Secret Scanner Security Boundaries", () => {
  it("detects unsafe public environment configuration", async () => {
    await writeFile(
      join(root, ".env"),
      "VITE_GEMINI_API_KEY=synthetic-public-secret"
    );

    const result = await scanSecrets(root);

    expect(result.findings).toContainEqual({
      path: ".env",
      line: 1,
      rule: "unsafe-env-config",
      detector: "regex",
      redacted: "[REDACTED]"
    });

    expect(JSON.stringify(result))
      .not.toContain("synthetic-public-secret");
  });

  it("ignores placeholder credentials", async () => {
    await writeFile(
      join(root, ".env.example"),
      "GEMINI_API_KEY=your-api-key\nACCESS_TOKEN=placeholder"
    );

    const result = await scanSecrets(root);

    expect(result.findings).toEqual([]);
  });

  it("detects token signatures independently of variable names", async () => {
    const token = "ghp_" + "A".repeat(36);

    await writeFile(
      join(root, "config.ts"),
      `const value = "${token}";`
    );

    const result = await scanSecrets(root);

    expect(result.findings).toContainEqual({
      path: "config.ts",
      line: 1,
      rule: "exposed-token",
      detector: "regex",
      redacted: "[REDACTED]"
    });

    expect(JSON.stringify(result)).not.toContain(token);
  });

  it("does not scan hard links", async () => {
    const outside = await mkdtemp(
      join(tmpdir(), "hw2-external-")
    );

    try {
      const target = join(outside, "private.env");

      await writeFile(
        target,
        "API_KEY=synthetic-external-secret"
      );

      await link(target, join(root, ".env"));

      const result = await scanSecrets(root);

      expect(result.scannedFiles).toBe(0);
      expect(result.findings).toEqual([]);
    } finally {
      await rm(outside, {
        recursive: true,
        force: true
      });
    }
  });

  it("skips oversized files", async () => {
    await writeFile(
      join(root, "large.ts"),
      "x".repeat(256 * 1024 + 1)
    );

    const result = await scanSecrets(root);

    expect(result.scannedFiles).toBe(0);
    expect(result.truncated).toBe(true);
  });

  it("reports truncation when regex findings exceed the limit", async () => {
    const source = Array.from(
      { length: 201 },
      (_, i) => `API_KEY_${i}=synthetic-secret-${i}`
    ).join("\n");

    await writeFile(join(root, ".env"), source);

    const result = await scanSecrets(root);

    expect(result.findings).toHaveLength(200);
    expect(result.truncated).toBe(true);
  });

  it("reports truncation when AST findings exceed the limit", async () => {
    const source = Array.from(
      { length: 201 },
      (_, i) => `const apiKey${i} = "synthetic-secret-${i}";`
    ).join("\n");

    await writeFile(join(root, "config.ts"), source);

    const result = await scanSecrets(root);

    expect(result.findings).toHaveLength(200);
    expect(result.truncated).toBe(true);
  });
});
