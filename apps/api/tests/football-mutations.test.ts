import express from "express";
import type { ErrorRequestHandler } from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import {
  applyDashboardEvent,
  initialDashboard
} from "@s3t-pulse/football";
import { createFootballRouter } from "../src/routes/football.js";

const event = {
  eventId: "step11-match",
  type: "match.updated" as const,
  payload: {
    id: "step11-match",
    playedAt: "2026-12-20T12:00:00Z",
    status: "completed" as const,
    result: "loss" as const
  }
};

function makeApp(authenticated: boolean, duplicate = false) {
  const apply = vi.fn(async () => ({
    dashboard: applyDashboardEvent(initialDashboard, event),
    duplicate
  }));

  const authenticate = vi.fn(async () => {
    if (!authenticated) {
      throw Object.assign(new Error("Authentication required"), {
        status: 401
      });
    }

    return "verified-test-user";
  });

  const app = express();
  app.use(express.json());

  app.use("/football", createFootballRouter({
    read: async () => structuredClone(initialDashboard),
    apply
  }, authenticate));

  const errors: ErrorRequestHandler = (
    error: unknown,
    _req,
    res,
    next
  ) => {
    void next;

    const status =
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof error.status === "number"
        ? error.status
        : 500;

    res.status(status).json({ error: "Request failed" });
  };

  app.use(errors);

  return { app, apply };
}

describe("Football mutations", () => {
  it("authenticates before accepting a mutation", async () => {
    const { app, apply } = makeApp(false);

    await request(app)
      .post("/football/events")
      .send({ invalid: true })
      .expect(401);

    expect(apply).not.toHaveBeenCalled();
  });

  it("applies a valid event with the server-verified actor", async () => {
    const { app, apply } = makeApp(true);

    const response = await request(app)
      .post("/football/events")
      .send(event)
      .expect(201);

    expect(apply).toHaveBeenCalledWith(
      event,
      "verified-test-user"
    );

    expect(response.body.simulated).toBe(true);
    expect(response.body.duplicate).toBe(false);
    expect(response.body.dashboard.matches)
      .toEqual(expect.arrayContaining([event.payload]));
  });

  it("returns 200 for an existing identical event", async () => {
    const { app } = makeApp(true, true);

    const response = await request(app)
      .post("/football/events")
      .send(event)
      .expect(200);

    expect(response.body.duplicate).toBe(true);
  });

  it("rejects malformed events before calling the store", async () => {
    const { app, apply } = makeApp(true);

    await request(app)
      .post("/football/events")
      .send({ ...event, payload: { id: "broken" } })
      .expect(400);

    expect(apply).not.toHaveBeenCalled();
  });
});
