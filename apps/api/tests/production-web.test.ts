import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/app.js";

let webRoot: string;
const marker = "S3T_DEPLOYMENT_TEST_SHELL";

function dependencies() {
  return {
    verifyToken: vi.fn(),
    tickets: { create: vi.fn(), claim: vi.fn() },
    posts: {
      create: vi.fn(),
      list: vi.fn().mockResolvedValue([])
    },
    cloudinary: { sign: vi.fn(), verify: vi.fn() }
  };
}

beforeAll(() => {
  webRoot = mkdtempSync(join(tmpdir(), "s3t-web-test-"));
  mkdirSync(join(webRoot, "assets"));

  writeFileSync(
    join(webRoot, "index.html"),
    `<!doctype html><html><body>${marker}</body></html>`
  );

  writeFileSync(
    join(webRoot, "assets", "app-test.js"),
    'console.log("S3T_ASSET_TEST");'
  );

  writeFileSync(join(webRoot, ".env"), "NOT_A_REAL_SECRET");
});

afterAll(() => {
  if (webRoot) {
    rmSync(webRoot, { recursive: true, force: true });
  }
});

describe("Production web hosting", () => {
  it.each([
    "/",
    "/evidence",
    "/reels",
    "/football",
    "/dossier/650000000000000000000001",
    "/unknown-client-page"
  ])("serves the React shell for browser navigation to %s", async path => {
    const app = createApp(dependencies(), { webRoot });

    const response = await request(app)
      .get(path)
      .set("Accept", "text/html")
      .expect(200)
      .expect("Content-Type", /html/);

    expect(response.text).toContain(marker);
  });

  it("serves built JavaScript assets", async () => {
    const app = createApp(dependencies(), { webRoot });

    const response = await request(app)
      .get("/assets/app-test.js")
      .expect(200)
      .expect("Content-Type", /javascript/);

    expect(response.text).toContain("S3T_ASSET_TEST");
  });

  it.each([
    "/api/unknown",
    "/api/v2/unknown",
    "/assets/missing.js",
    "/assets/missing",
    "/missing.css",
    "/.env"
  ])("does not turn %s into a successful HTML page", async path => {
    const app = createApp(dependencies(), { webRoot });

    const response = await request(app)
      .get(path)
      .set("Accept", "text/html")
      .expect(404);

    expect(response.text).not.toContain(marker);
    expect(response.text).not.toContain("NOT_A_REAL_SECRET");
  });

  it("keeps unknown API responses as JSON", async () => {
    const app = createApp(dependencies(), { webRoot });

    await request(app)
      .get("/api/unknown")
      .set("Accept", "text/html")
      .expect(404)
      .expect("Content-Type", /json/)
      .expect({ error: "Route not found" });
  });

  it("preserves authentication on protected mutations", async () => {
    const app = createApp(dependencies(), { webRoot });

    await request(app)
      .post("/api/v2/media/sign")
      .send({ contentType: "image/png", size: 100 })
      .expect(401)
      .expect({ error: "Authentication required" });
  });

  it("keeps API-only behavior when web hosting is disabled", async () => {
    const app = createApp(dependencies());

    await request(app).get("/api/health")
      .expect(200)
      .expect({ status: "ok" });

    await request(app).get("/evidence").expect(404);
  });

  it("fails clearly when the configured web build is missing", () => {
    expect(() => createApp(dependencies(), {
      webRoot: join(webRoot, "missing-build")
    })).toThrow(/Web build/);
  });
});
