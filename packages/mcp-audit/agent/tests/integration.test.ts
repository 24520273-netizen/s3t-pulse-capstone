import { describe, it, expect, vi } from "vitest";
import type { AddressInfo } from "node:net";

import {
  mkdtemp,
  writeFile,
  rm
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  connectDeveloperMcp
} from "../src/mcp-client.js";

import {
  createGeminiClients,
  dispatchGeminiCall
} from "../src/gemini.js";

import {
  startHttpTransport
} from "../../server/src/transports/http.js";

describe("Gemini and MCP integration", () => {
  it("calls a real MCP v2 server over HTTP", async () => {
    const root = await mkdtemp(
      join(tmpdir(), "lab6-remote-")
    );

    const source = '<img src="logo.svg">';

    await writeFile(
      join(root, "index.html"),
      source
    );

    const server = await startHttpTransport(root, 0);

    const address = server.address() as AddressInfo;

    let connection:
      Awaited<ReturnType<typeof connectDeveloperMcp>>
      | undefined;

    try {
      connection = await connectDeveloperMcp(
        `http://127.0.0.1:${address.port}/mcp`
      );

      expect(connection.protocol).toBe("modern");

      expect(
        await connection.call("scan_env_secrets", {})
      ).toMatchObject({
        findings: []
      });

      expect(
        await connection.call("propose_a11y_patch", {
          path: "index.html"
        })
      ).toMatchObject({
        path: "index.html",
        before: source,
        after: '<img src="logo.svg" alt="Demo logo">',
        diff: expect.any(String)
      });

      await expect(
        connection.call("list_files", {})
      ).rejects.toThrow(/not allowed/i);

      await expect(
        connection.call("read_source", {
          path: "index.html"
        })
      ).rejects.toThrow(/not allowed/i);
      await expect(
        connection.call("applyPatch", {})
      ).rejects.toThrow(/not allowed/i);

    } finally {
      await connection?.close();

      await new Promise<void>(resolve => {
        server.close(() => resolve());
        server.closeAllConnections();
      });

      await rm(root, {
        recursive: true,
        force: true
      });
    }
  });

  it("rejects insecure remote MCP endpoints", async () => {
    await expect(
      connectDeveloperMcp(
        "http://untrusted.example/mcp"
      )
    ).rejects.toThrow(/not allowed/i);
  });

  it("requires Gemini environment configuration", () => {
    expect(() => createGeminiClients({}))
      .toThrow(/required/i);
  });

  it("constructs both Gemini SDK clients", () => {
    const clients = createGeminiClients({
      GEMINI_API_KEY: "test-fixture-only",
      GEMINI_MODEL: "test-model"
    });

    expect(clients.model).toBeDefined();
    expect(clients.native).toBeDefined();
  });

  it("dispatches only allowed Gemini functions", async () => {
    const mcp = vi.fn(async () => ({
      findings: []
    }));

    expect(
      await dispatchGeminiCall({
        name: "scan_env_secrets",
        args: {}
      }, mcp)
    ).toEqual({
      findings: []
    });

    await expect(
      dispatchGeminiCall({
        name: "applyPatch",
        args: {}
      }, mcp)
    ).rejects.toThrow(/not allowed/i);

    expect(mcp).toHaveBeenCalledTimes(1);
  });
});
