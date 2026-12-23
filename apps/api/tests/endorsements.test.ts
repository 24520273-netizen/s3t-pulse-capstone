import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { demoReels } from "../src/data/reels.js";
import { EndorsementError } from "../src/endorsements.js";
import type { EndorsementStore } from "../src/endorsements.js";

const reel = {
  ...demoReels[0],
  endorsements: 1
};

const path = `/api/v2/reels/${reel._id}/endorse`;

function setup() {
  const endorse = vi.fn<EndorsementStore["endorse"]>()
    .mockResolvedValue(reel);

  const app = createApp({
    verifyToken: async token => {
      if (token === "test-token") return "verified-user";
      throw new Error("Invalid token");
    },
    tickets: { create: vi.fn(), claim: vi.fn() },
    posts: { create: vi.fn(), list: vi.fn() },
    cloudinary: { sign: vi.fn(), verify: vi.fn() },
    endorsements: { endorse }
  });

  return { app, endorse };
}

describe("Authenticated endorsement API", () => {
  it("requires authentication", async () => {
    const { app, endorse } = setup();

    await request(app).patch(path).send({}).expect(401);

    expect(endorse).not.toHaveBeenCalled();
  });

  it("uses the UID returned by token verification", async () => {
    const { app, endorse } = setup();

    const response = await request(app)
      .patch(path)
      .auth("test-token", { type: "bearer" })
      .send({})
      .expect(200);

    expect(response.body.reel.endorsements).toBe(1);

    expect(endorse).toHaveBeenCalledWith(
      reel._id,
      "verified-user"
    );
  });

  it("rejects client-supplied identity", async () => {
    const { app, endorse } = setup();

    await request(app)
      .patch(path)
      .auth("test-token", { type: "bearer" })
      .send({ uid: "untrusted-user" })
      .expect(400);

    expect(endorse).not.toHaveBeenCalled();
  });

  it("rejects malformed reel identifiers", async () => {
    const { app, endorse } = setup();

    await request(app)
      .patch("/api/v2/reels/not-an-id/endorse")
      .auth("test-token", { type: "bearer" })
      .send({})
      .expect(400);

    expect(endorse).not.toHaveBeenCalled();
  });

  it("returns 409 for an existing endorsement", async () => {
    const { app, endorse } = setup();

    endorse.mockRejectedValue(
      new EndorsementError(409, "Already endorsed this reel")
    );

    await request(app)
      .patch(path)
      .auth("test-token", { type: "bearer" })
      .send({})
      .expect(409);
  });

  it("shares duplicate prevention across PATCH and POST aliases", async () => {
    const { app, endorse } = setup();

    endorse
      .mockResolvedValueOnce(reel)
      .mockRejectedValueOnce(
        new EndorsementError(409, "Already endorsed this reel")
      );

    await request(app)
      .patch(path)
      .auth("test-token", { type: "bearer" })
      .send({})
      .expect(200);

    await request(app)
      .post(`/api/v2/reels/${reel._id}/signatures`)
      .auth("test-token", { type: "bearer" })
      .send({})
      .expect(409);

    expect(endorse).toHaveBeenCalledTimes(2);
  });
});
