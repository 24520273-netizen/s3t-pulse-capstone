import { describe, it, expect } from "vitest";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { resolve } from "node:path";

import { Client } from "@modelcontextprotocol/client";

import {
  StdioClientTransport
} from "@modelcontextprotocol/client/stdio";

const entry = resolve(
  "packages/mcp-audit/dist/server/src/transports/stdio.js"
);

async function captureStdio() {
  const child = spawn(
    process.execPath,
    [entry],
    {
      cwd: process.cwd(),
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true
    }
  );

  let stdout = "";
  let stderr = "";
  let timedOut = false;

  const closed = once(child, "close");

  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");

  child.stdout.on("data", chunk => {
    stdout += chunk;

    if (stdout.includes("\n")) {
      child.stdin.end();
    }
  });

  child.stderr.on("data", chunk => {
    stderr += chunk;
  });

  const timer = setTimeout(() => {
    timedOut = true;
    child.kill();
  }, 8000);

  child.stdin.write(JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: {
        name: "raw-stdio-test",
        version: "1.0.0"
      }
    }
  }) + "\n");

  try {
    await closed;
  } finally {
    clearTimeout(timer);
  }

  if (timedOut) {
    throw new Error("Stdio server did not respond");
  }

  return { stdout, stderr };
}

describe("MCP Stdio Transport Security", () => {
  it("writes only valid JSON-RPC frames to stdout", async () => {
    const { stdout } = await captureStdio();

    const lines = stdout
      .split(/\r?\n/)
      .filter(line => line.trim());

    expect(lines.length).toBeGreaterThan(0);

    const frames = lines.map(line => JSON.parse(line));

    for (const frame of frames) {
      expect(frame.jsonrpc).toBe("2.0");
    }

    expect(frames).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 1,
          result: expect.any(Object)
        })
      ])
    );
  });

  it("sends application startup diagnostics to stderr", async () => {
    const { stdout, stderr } = await captureStdio();

    expect(stderr).toContain("MCP server ready");
    expect(stdout).not.toContain("MCP server ready");
  });

  it("serves protocol 2026-07-28 over real stdio", async () => {
    const client = new Client(
      {
        name: "stdio-test-client",
        version: "1.0.0"
      },
      {
        versionNegotiation: {
          mode: {
            pin: "2026-07-28"
          }
        }
      }
    );

    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [entry],
      cwd: process.cwd(),
      stderr: "pipe"
    });

    try {
      await client.connect(transport);

      expect(client.getProtocolEra()).toBe("modern");

      const result = await client.listTools();

      expect(result.tools.map(tool => tool.name).sort()).toEqual([
        "audit_wcag_route",
        "propose_a11y_patch",
        "scan_env_secrets"
      ]);
    } finally {
      await client.close();
    }
  });
});
