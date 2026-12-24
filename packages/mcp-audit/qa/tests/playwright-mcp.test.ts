import { describe, it, expect } from "vitest";
import { mkdtemp, cp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AddressInfo } from "node:net";

import { startDemoServer } from "../src/demo-server.js";

import {
  inspectWithPlaywright
} from "../src/playwright-mcp.js";

describe("Real Playwright MCP integration", () => {
  it("rejects external navigation targets", async () => {
    await expect(
      inspectWithPlaywright("https://example.com")
    ).rejects.toThrow(/not allowed/i);
  });

  it("retrieves accessibility snapshots before and after repair", async () => {
    const root = await mkdtemp(
      join(tmpdir(), "lab6-browser-")
    );

    await cp(resolve("packages/mcp-audit/fixtures/a11y"), root, {
      recursive: true
    });

    const server = await startDemoServer(root, 0);
    const address = server.address() as AddressInfo;

    const url = `http://127.0.0.1:${address.port}`;

    try {
      const before = await inspectWithPlaywright(url);

      expect(before.snapshot)
        .toContain("AI-Powered Web QA");

      expect(before.snapshot)
        .toMatch(/button\s+"Run UI Check"/);

      expect(before.snapshot)
        .not.toMatch(/(?:img|image)\s+"Demo logo"/);

      const file = join(root, "index.html");
      const source = await readFile(file, "utf8");

      expect(source).toContain('<img src="logo.svg">');

      await writeFile(
        file,
        source.replace(
          '<img src="logo.svg">',
          '<img src="logo.svg" alt="Demo logo">'
        )
      );

      const after = await inspectWithPlaywright(url);

      expect(after.snapshot)
        .toMatch(/(?:img|image)\s+"Demo logo"/);

    } finally {
      await new Promise<void>(resolve => {
        server.close(() => resolve());
        server.closeAllConnections();
      });

      await rm(root, {
        recursive: true,
        force: true
      });
    }
  }, 120000);
});
