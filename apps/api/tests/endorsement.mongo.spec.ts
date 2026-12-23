import mongoose from "mongoose";
import request from "supertest";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi
} from "vitest";
import { createApp } from "../src/app.js";
import { ReelModel } from "../src/reels.js";
import {
  createMongoEndorsementStore,
  SignatureModel
} from "../src/endorsements.js";
import { demoReels } from "../src/data/reels.js";

const created: mongoose.Types.ObjectId[] = [];

const app = createApp({
  verifyToken: async token => token,
  tickets: { create: vi.fn(), claim: vi.fn() },
  posts: { create: vi.fn(), list: vi.fn() },
  cloudinary: { sign: vi.fn(), verify: vi.fn() },
  endorsements: createMongoEndorsementStore()
});

beforeAll(async () => {
  const uri = process.env.MONGODB_TEST_URI;

  if (!uri ||
      new URL(uri).pathname !== "/s3t_pulse_capstone_test") {
    throw new Error("Dedicated capstone test database required");
  }

  await mongoose.connect(uri, {
    dbName: "s3t_pulse_capstone_test",
    serverSelectionTimeoutMS: 5000
  });

  const db = mongoose.connection.db;

  if (!db) throw new Error("Database unavailable");

  const hello = await db.admin().command({ hello: 1 });

  if (!hello.setName || !hello.isWritablePrimary) {
    throw new Error("Replica set primary required");
  }

  await ReelModel.init();
  await SignatureModel.init();
});

afterEach(async () => {
  vi.restoreAllMocks();

  if (created.length > 0 &&
      mongoose.connection.readyState === 1) {
    await SignatureModel.deleteMany({
      reelId: { $in: created }
    });

    await ReelModel.deleteMany({
      _id: { $in: created }
    });
  }

  created.length = 0;
});

afterAll(async () => {
  await mongoose.disconnect();
});

async function makeReel() {
  const reel = await ReelModel.create({
    ...demoReels[0],
    _id: new mongoose.Types.ObjectId(),
    endorsements: 0
  });

  created.push(reel._id);
  return reel;
}

function sendVote(
  id: string,
  uid: string,
  method: "patch" | "post" = "patch"
) {
  const endpoint = method === "patch"
    ? `/api/v2/reels/${id}/endorse`
    : `/api/v2/reels/${id}/signatures`;

  const operation = method === "patch"
    ? request(app).patch(endpoint)
    : request(app).post(endpoint);

  return operation
    .auth(uid, { type: "bearer" })
    .send({});
}

async function verifyCount(
  id: mongoose.Types.ObjectId,
  expected: number
) {
  const reel = await ReelModel.findById(id);
  const signatures = await SignatureModel.countDocuments({
    reelId: id
  });

  expect(reel?.endorsements).toBe(expected);
  expect(signatures).toBe(expected);
}

describe("Live MongoDB endorsement concurrency", () => {
  it("allows one of twenty requests from the same user", async () => {
    const reel = await makeReel();

    const responses = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        sendVote(
          reel._id.toString(),
          "same-test-user",
          index % 2 === 0 ? "patch" : "post"
        )
      )
    );

    const statuses = responses.map(response => response.status);

    expect(statuses.filter(status => status === 200)).toHaveLength(1);
    expect(statuses.filter(status => status === 409)).toHaveLength(19);

    await verifyCount(reel._id, 1);
  });

  it("preserves twenty increments from distinct users", async () => {
    const reel = await makeReel();

    const responses = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        sendVote(
          reel._id.toString(),
          `distinct-test-user-${index}`,
          index % 2 === 0 ? "patch" : "post"
        )
      )
    );

    expect(responses.map(response => response.status))
      .toEqual(Array(20).fill(200));

    await verifyCount(reel._id, 20);
  });

  it("rolls back the signature if updating the counter fails", async () => {
    const reel = await makeReel();

    vi.spyOn(ReelModel, "findByIdAndUpdate")
      .mockRejectedValueOnce(new Error("Forced test failure"));

    await sendVote(
      reel._id.toString(),
      "rollback-test-user"
    ).expect(500);

    await verifyCount(reel._id, 0);
  });
});
