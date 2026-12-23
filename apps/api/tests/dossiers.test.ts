import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createDossierRouter } from "../src/routes/dossiers.js";

function createTestApp() {
  const app = express();

  app.use("/api/v2/dossiers", createDossierRouter());

  app.use((_req, res) => {
    res.status(404).json({
      error: "Route not found"
    });
  });

  return app;
}

describe("Dossier read API", () => {
  it.each([
    ["himass", "Himass", "DEMO-001"],
    ["tanvuu", "TanVuu", "DEMO-002"]
  ])("returns the correct dossier for %s", async (id, name, caseId) => {
    const response = await request(createTestApp())
      .get(`/api/v2/dossiers/${id}`)
      .expect(200)
      .expect("Content-Type", /json/);

    expect(response.body.dossier).toMatchObject({
      id,
      playerName: name,
      caseId
    });

    expect(response.body.dossier.summary)
      .toContain("Fictional");

    expect(response.body.dossier.evidence)
      .toEqual(expect.arrayContaining([
        expect.any(String)
      ]));

    expect(response.body.serverTimeMs)
      .toEqual(expect.any(Number));
  });

  it("explicitly marks the response as simulated data", async () => {
    const response = await request(createTestApp())
      .get("/api/v2/dossiers/himass")
      .expect(200);

    expect(response.body.simulated).toBe(true);
  });

  it("disables caching of dossier responses", async () => {
    await request(createTestApp())
      .get("/api/v2/dossiers/himass")
      .expect(200)
      .expect("Cache-Control", "no-store");
  });

  it("returns JSON 404 for a missing dossier", async () => {
    await request(createTestApp())
      .get("/api/v2/dossiers/unknown-demo")
      .expect(404)
      .expect("Content-Type", /json/);
  });

  it("rejects a malformed dossier identifier", async () => {
    await request(createTestApp())
      .get("/api/v2/dossiers/%24where")
      .expect(400)
      .expect("Content-Type", /json/);
  });
});
