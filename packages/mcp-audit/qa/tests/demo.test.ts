import {
  describe, it, expect,
  beforeAll, afterAll
} from "vitest";

import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import { resolve } from "node:path";

import {
  startDemoServer
} from "../src/demo-server.js";

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = await startDemoServer(
    resolve("packages/mcp-audit/fixtures/a11y"),
    0
  );

  const address = server.address() as AddressInfo;

  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>(resolve => {
    server.close(() => resolve());
    server.closeAllConnections();
  });
});

describe("Isolated QA demo", () => {
  it("binds only to loopback", () => {
    expect(
      (server.address() as AddressInfo).address
    ).toBe("127.0.0.1");
  });

  it("serves the demo HTML", async () => {
    const response = await fetch(baseUrl);

    expect(response.status).toBe(200);

    expect(response.headers.get("content-type"))
      .toContain("text/html");

    expect(await response.text())
      .toContain("AI-Powered Web QA");
  });

  it("serves the logo asset", async () => {
    const response = await fetch(
      `${baseUrl}/logo.svg`
    );

    expect(response.status).toBe(200);

    expect(response.headers.get("content-type"))
      .toContain("image/svg+xml");
  });

  it("serves CSS and JavaScript", async () => {
    const css = await fetch(`${baseUrl}/styles.css`);
    const js = await fetch(`${baseUrl}/app.js`);

    expect(css.status).toBe(200);
    expect(js.status).toBe(200);

    expect(css.headers.get("content-type"))
      .toContain("text/css");

    expect(js.headers.get("content-type"))
      .toContain("javascript");
  });

  it("blocks access to non-approved files", async () => {
    const response = await fetch(
      `${baseUrl}/.env`
    );

    expect(response.status).toBe(404);
  });

  it("rejects mutating HTTP methods", async () => {
    const response = await fetch(baseUrl, {
      method: "POST"
    });

    expect(response.status).toBe(405);
  });
});
