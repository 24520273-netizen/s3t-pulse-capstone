import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach
} from "vitest";

import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";

import {
  Client,
  StreamableHTTPClientTransport
} from "@modelcontextprotocol/client";

import {
  startHttpTransport
} from "../src/transports/http.js";

let server: Server;
let endpoint: string;

beforeEach(async () => {
  server = await startHttpTransport(
    resolve("packages/mcp-audit/fixtures/a11y"),
    0
  );

  const address = server.address() as AddressInfo;

  endpoint = `http://127.0.0.1:${address.port}/mcp`;
});

afterEach(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close(error => {
      if (error) reject(error);
      else resolve();
    });

    server.closeAllConnections();
  });
});

describe("MCP HTTP Transport Security", () => {
  it("binds exclusively to loopback", () => {
    const address = server.address() as AddressInfo;

    expect(address.address).toBe("127.0.0.1");
  });

  it.each([
    "https://untrusted.example",
    "null"
  ])("rejects invalid Origin: %s", async origin => {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Origin: origin,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list"
      })
    });

    expect(response.status).toBe(403);
  });

  it.each([
    undefined,
    "http://127.0.0.1:5174"
  ])("accepts permitted MCP clients: %s", async origin => {
    const client = new Client(
      {
        name: "http-security-test",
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

    const transport = new StreamableHTTPClientTransport(
      new URL(endpoint),
      {
        fetch: (url, init) => {
          const request = new Request(url, init);

          if (origin) {
            request.headers.set("Origin", origin);
          }

          return fetch(request);
        }
      }
    );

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
