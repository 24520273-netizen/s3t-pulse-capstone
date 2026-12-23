import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { AppealModel, appealFingerprint } from "../src/appeals.js";
import type { AppealStore, AppealWriteResult } from "../src/appeals.js";

const values = {
  dossierId: "himass", reason: "procedural" as const,
  description: "Academic demonstration request for a fictional case review.",
  evidenceReference: "", confirmation: true,
  clientRequestId: "5c2c992e-5fa2-4f4b-8cda-f742e6890d31"
};
function setup() {
  const rows = new Map<string, { fingerprint: string; id: string }>();
  const create = vi.fn<AppealStore["create"]>(async (uid, input): Promise<AppealWriteResult> => {
    const key = `${uid}:${input.clientRequestId}`;
    const fingerprint = appealFingerprint(input);
    const previous = rows.get(key);
    if (previous) return previous.fingerprint === fingerprint
      ? { kind: "existing", appeal: { id: previous.id, status: "submitted" } }
      : { kind: "conflict" };
    const id = randomUUID();
    rows.set(key, { fingerprint, id });
    return { kind: "created", appeal: { id, status: "submitted" } };
  });
  const app = createApp({
    verifyToken: async token => { if (token === "test-token") return "user-1"; throw new Error("Invalid"); },
    tickets: { create: vi.fn(), claim: vi.fn() },
    posts: { create: vi.fn(), list: vi.fn() },
    cloudinary: { sign: vi.fn(), verify: vi.fn() },
    appeals: { create }
  });
  return { app, create, rows };
}
const path = "/api/v2/dossiers/himass/appeals";
describe("Authenticated appeal API", () => {
  it("requires authentication before processing mutations", async () => {
    const { app, create } = setup();
    await request(app).post(path).send(values).expect(401);
    expect(create).not.toHaveBeenCalled();
  });
  it("rejects invalid tokens", async () => {
    const { app, create } = setup();
    await request(app).post(path).auth("invalid", { type: "bearer" }).send(values).expect(401);
    expect(create).not.toHaveBeenCalled();
  });
  it("stores the verified user, ignoring no client-supplied identity", async () => {
    const { app, create } = setup();
    const response = await request(app).post(path).auth("test-token", { type: "bearer" }).send(values).expect(201);
    expect(response.body.appeal.status).toBe("submitted");
    expect(create).toHaveBeenCalledWith("user-1", values);
  });
  it("rejects unknown identity fields", async () => {
    const { app, create } = setup();
    await request(app).post(path).auth("test-token", { type: "bearer" })
      .send({ ...values, authorUid: "another-user" }).expect(400);
    expect(create).not.toHaveBeenCalled();
  });
  it("validates form content", async () => {
    const { app, create } = setup();
    await request(app).post(path).auth("test-token", { type: "bearer" })
      .send({ ...values, confirmation: false }).expect(400);
    expect(create).not.toHaveBeenCalled();
  });
  it("rejects a route and payload identifier mismatch", async () => {
    const { app, create } = setup();
    await request(app).post(path).auth("test-token", { type: "bearer" })
      .send({ ...values, dossierId: "tanvuu" }).expect(400);
    expect(create).not.toHaveBeenCalled();
  });
  it("returns the same receipt on replay and rejects conflicting reuse", async () => {
    const { app, rows } = setup();
    const send = (body: typeof values) => request(app).post(path).auth("test-token", { type: "bearer" }).send(body);
    const first = await send(values).expect(201);
    const replay = await send(values).expect(200);
    expect(replay.body).toEqual(first.body);
    await send({ ...values, description: "A different academic description for the same request." }).expect(409);
    expect(rows.size).toBe(1);
  });
  it("returns 404 for an unknown dossier", async () => {
    const { app, create } = setup();
    await request(app).post("/api/v2/dossiers/missing/appeals")
      .auth("test-token", { type: "bearer" }).send({ ...values, dossierId: "missing" }).expect(404);
    expect(create).not.toHaveBeenCalled();
  });
});
describe("Appeal MongoDB schema", () => {
  it("requires an author and request identity", () => {
    const error = new AppealModel().validateSync();
    expect(Object.keys(error?.errors ?? {})).toEqual(expect.arrayContaining(["authorUid", "clientRequestId", "dossierId"]));
  });
  it("defines a unique per-user request index", () => {
    expect(AppealModel.schema.indexes().some(([fields, options]) =>
      fields.authorUid === 1 && fields.clientRequestId === 1 && options.unique === true)).toBe(true);
  });
  it("enables timestamps and a descending createdAt index", () => {
    expect(AppealModel.schema.options.timestamps).toBe(true);
    expect(AppealModel.schema.indexes().some(([fields]) => fields.createdAt === -1)).toBe(true);
  });
});
