import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach
} from "vitest";

import { createServer as createHttpServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  Client,
  StreamableHTTPClientTransport
} from "@modelcontextprotocol/client";

import {
  createMcpHandler
} from "@modelcontextprotocol/server";

import { createServer } from "../src/server.js";

const brokenPage = `
<!DOCTYPE html>
<html lang="en">
<head><title>Accessibility Fixture</title></head>
<body>
  <main>
    <h1>QA Demo</h1>
    <h3>Skipped heading level</h3>
    <button></button>
    <input type="text" id="email">
    <img src="/logo.svg">
  </main>
</body>
</html>
`;

const repairedPage = `
<!DOCTYPE html>
<html lang="en">
<head><title>Accessible Fixture</title></head>
<body>
  <main>
    <h1>QA Demo</h1>
    <h2>Account</h2>
    <button>Submit</button>
    <label for="email">Email</label>
    <input type="text" id="email">
    <img src="/logo.svg" alt="Demo logo">
  </main>
</body>
</html>
`;

let root: string;
let origin: string;
let outsideOrigin: string;
let outsideRequests: number;
let web: Server;
let outside: Server;
let client: Client;
let handler: ReturnType<typeof createMcpHandler>;

async function listen(server: Server) {
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address() as AddressInfo;

  return `http://127.0.0.1:${address.port}`;
}

async function closeServer(server: Server) {
  await new Promise<void>(resolve => {
    server.close(() => resolve());
    server.closeAllConnections();
  });
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "hw2-audit-"));
  outsideRequests = 0;

  outside = createHttpServer((_req, res) => {
    outsideRequests++;
    res.end("Outside permitted origin");
  });

  outsideOrigin = await listen(outside);

  web = createHttpServer((req, res) => {
    if (req.url === "/external-resource") {
      res.writeHead(200, {
        "Content-Type": "text/html"
      });

      res.end(`
        <html lang="en">
          <body>
            <h1>External resource test</h1>
            <img src="${outsideOrigin}/private.svg" alt="External">
          </body>
        </html>
      `);
      return;
    }

    if (req.url === "/password") {
      res.writeHead(200, {
        "Content-Type": "text/html"
      });

      res.end(`
        <html lang="en">
          <body>
            <h1>Login</h1>
            <input type="password" id="password">
          </body>
        </html>
      `);
      return;
    }

    if (req.url === "/accessible-names") {
      res.writeHead(200, {
        "Content-Type": "text/html"
      });

      res.end(`
        <html lang="en">
          <body>
            <h1>Accessible controls</h1>
            <button aria-label="Close"></button>
            <label for="password">Password</label>
            <input type="password" id="password">
            <input type="text" aria-label="Username">
            <img src="/logo.svg" alt="">
            <button hidden></button>
          </body>
        </html>
      `);
      return;
    }

    if (req.url === "/redirect") {
      res.writeHead(302, {
        Location: outsideOrigin
      });
      res.end();
      return;
    }

    if (req.url === "/logo.svg") {
      res.writeHead(200, {
        "Content-Type": "image/svg+xml"
      });
      res.end(
        '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>'
      );
      return;
    }

    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8"
    });

    res.end(
      req.url === "/good" ? repairedPage : brokenPage
    );
  });

  origin = await listen(web);

  handler = createMcpHandler(() =>
    createServer(root, {
      auditOrigin: origin
    })
  );

  client = new Client(
    {
      name: "hw2-route-audit-test",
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

  await client.connect(
    new StreamableHTTPClientTransport(
      new URL("http://127.0.0.1/mcp"),
      {
        fetch: (url, init) =>
          handler.fetch(new Request(url, init))
      }
    )
  );
});

afterEach(async () => {
  try {
    await client?.close();
  } finally {
    try {
      await handler?.close();
    } finally {
      await closeServer(web);
      await closeServer(outside);
      await rm(root, {
        recursive: true,
        force: true
      });
    }
  }
});

describe("Homework 2 - WCAG Route Audit", () => {
  it("registers audit_wcag_route as read-only", async () => {
    const result = await client.listTools();

    const audit = result.tools.find(
      tool => tool.name === "audit_wcag_route"
    );

    expect(audit).toBeDefined();
    expect(audit?.annotations?.readOnlyHint).toBe(true);
    expect(audit?.outputSchema).toBeDefined();
  });

  it("detects real accessibility violations", async () => {
    const result = await client.callTool({
      name: "audit_wcag_route",
      arguments: {
        url: `${origin}/bad`
      }
    });

    expect(result.isError).not.toBe(true);

    expect(result.structuredContent).toMatchObject({
      url: `${origin}/bad`,
      violationCount: expect.any(Number),
      violations: expect.arrayContaining([
        expect.objectContaining({
          rule: "button-name"
        }),
        expect.objectContaining({
          rule: "input-label"
        }),
        expect.objectContaining({
          rule: "heading-order"
        }),
        expect.objectContaining({
          rule: "image-alt"
        })
      ])
    });

    const output = result.structuredContent as {
      violationCount: number;
      violations: unknown[];
    };

    expect(output.violationCount)
      .toBe(output.violations.length);
  }, 120000);

  it("reports zero violations for the repaired fixture", async () => {
    const result = await client.callTool({
      name: "audit_wcag_route",
      arguments: {
        url: `${origin}/good`
      }
    });

    expect(result.isError).not.toBe(true);

    expect(result.structuredContent).toMatchObject({
      url: `${origin}/good`,
      violationCount: 0,
      violations: []
    });
  }, 120000);

  it.each([
    "https://example.com",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "invalid-url"
  ])("rejects forbidden URL: %s", async url => {
    const result = await client.callTool({
      name: "audit_wcag_route",
      arguments: { url }
    });

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toBeUndefined();
  });

  it("rejects a different localhost origin", async () => {
    const result = await client.callTool({
      name: "audit_wcag_route",
      arguments: {
        url: outsideOrigin
      }
    });

    expect(result.isError).toBe(true);
    expect(outsideRequests).toBe(0);
  });

  it("blocks redirects outside the configured origin", async () => {
    const result = await client.callTool({
      name: "audit_wcag_route",
      arguments: {
        url: `${origin}/redirect`
      }
    });

    expect(result.isError).toBe(true);
    expect(outsideRequests).toBe(0);
  }, 120000);

  it("rejects unexpected input properties", async () => {
    const result = await client.callTool({
      name: "audit_wcag_route",
      arguments: {
        url: `${origin}/good`,
        bypassSecurity: true
      }
    });

    expect(result.isError).toBe(true);
  });
});


describe("Route Audit Security and Accuracy", () => {
  it("blocks external subresource requests", async () => {
    const result = await client.callTool({
      name: "audit_wcag_route",
      arguments: {
        url: `${origin}/external-resource`
      }
    });

    expect(result.isError).toBe(true);
    expect(outsideRequests).toBe(0);
  }, 120000);

  it("detects an unlabeled password input", async () => {
    const result = await client.callTool({
      name: "audit_wcag_route",
      arguments: {
        url: `${origin}/password`
      }
    });

    expect(result.isError).not.toBe(true);

    expect(result.structuredContent).toMatchObject({
      violationCount: 1,
      violations: [
        expect.objectContaining({
          rule: "input-label"
        })
      ]
    });
  }, 120000);

  it("accepts accessible names and decorative images", async () => {
    const result = await client.callTool({
      name: "audit_wcag_route",
      arguments: {
        url: `${origin}/accessible-names`
      }
    });

    expect(result.isError).not.toBe(true);

    expect(result.structuredContent).toMatchObject({
      violationCount: 0,
      violations: []
    });
  }, 120000);

  it("rejects URLs containing embedded credentials", async () => {
    const target = new URL(origin);

    target.username = "synthetic-user";
    target.password = "synthetic-password";

    const result = await client.callTool({
      name: "audit_wcag_route",
      arguments: {
        url: target.href
      }
    });

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toBeUndefined();

    expect(JSON.stringify(result))
      .not.toContain("synthetic-password");
  });
});
