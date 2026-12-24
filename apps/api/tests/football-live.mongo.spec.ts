import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it
} from "vitest";
import {
  createMongoFootballStore,
  FootballEventModel,
  StreakModel
} from "../src/football-mongo.js";

let dashboardId = "";
let store: ReturnType<typeof createMongoFootballStore>;

function matchEvent(id: string, day = 20) {
  return {
    eventId: id,
    type: "match.updated" as const,
    payload: {
      id,
      playedAt: `2026-12-${day}T12:00:00Z`,
      status: "completed" as const,
      result: "loss" as const
    }
  };
}

beforeAll(async () => {
  const uri = process.env.MONGODB_TEST_URI;

  if (!uri) {
    throw new Error("MONGODB_TEST_URI is required");
  }

  const parsed = new URL(uri);

  if (parsed.pathname !== "/s3t_pulse_capstone_test") {
    throw new Error("Dedicated test database required");
  }

  await mongoose.connect(uri, {
    dbName: "s3t_pulse_capstone_test",
    serverSelectionTimeoutMS: 5000
  });

  const hello = await mongoose.connection.db?.admin()
    .command({ hello: 1 });

  if (!hello?.setName || !hello.isWritablePrimary) {
    throw new Error("Replica set PRIMARY required");
  }

  await Promise.all([
    StreakModel.init(),
    FootballEventModel.init()
  ]);
});

beforeEach(async () => {
  dashboardId = `step11-${randomUUID()}`;
  store = createMongoFootballStore(dashboardId);
  await store.read();
});

afterEach(async () => {
  if (
    dashboardId &&
    mongoose.connection.readyState === 1
  ) {
    await FootballEventModel.deleteMany({ dashboardId });
    await StreakModel.deleteOne({ _id: dashboardId });
  }
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe("Live football persistence", () => {
  it("preserves state when a new store instance reads it", async () => {
    const event = matchEvent(randomUUID());

    await store.apply(event, "user-a");

    const restored = await createMongoFootballStore(
      dashboardId
    ).read();

    expect(restored.matches).toContainEqual(event.payload);
  });

  it("keeps every distinct concurrent event", async () => {
    const events = Array.from({ length: 8 }, (_, index) =>
      matchEvent(randomUUID(), index + 10)
    );

    await Promise.all(events.map(event =>
      store.apply(event, "user-a")
    ));

    const state = await store.read();

    for (const event of events) {
      expect(state.matches).toContainEqual(event.payload);
    }

    expect(await FootballEventModel.countDocuments({
      dashboardId
    })).toBe(8);
  });

  it("records one receipt for concurrent identical requests", async () => {
    const event = matchEvent(randomUUID());

    const results = await Promise.all(
      Array.from({ length: 12 }, () =>
        store.apply(event, "user-a")
      )
    );

    expect(results.filter(result => !result.duplicate))
      .toHaveLength(1);

    expect(await FootballEventModel.countDocuments({
      dashboardId,
      eventId: event.eventId
    })).toBe(1);

    const state = await store.read();

    expect(state.matches.filter(
      match => match.id === event.payload.id
    )).toHaveLength(1);
  });

  it("rejects event ID reuse with another actor or payload", async () => {
    const event = matchEvent(randomUUID());

    await store.apply(event, "user-a");

    await expect(
      store.apply(event, "user-b")
    ).rejects.toMatchObject({ status: 409 });

    await expect(store.apply({
      ...event,
      payload: {
        ...event.payload,
        result: "win"
      }
    }, "user-a")).rejects.toMatchObject({ status: 409 });
  });

  it("emits a MongoDB change after the committed write", async () => {
    const db = mongoose.connection.db;

    if (!db) {
      throw new Error("MongoDB connection unavailable");
    }

    const stream = db.collection("streaks").watch([{
      $match: {
        "documentKey._id": dashboardId,
        operationType: "update"
      }
    }], { maxAwaitTimeMS: 300 });

    try {
      await stream.tryNext();

      const event = matchEvent(randomUUID());
      const notification = stream.next();

      await store.apply(event, "user-a");

      const change = await notification;

      expect(change?.operationType).toBe("update");

      const state = await store.read();
      expect(state.matches).toContainEqual(event.payload);
    } finally {
      await stream.close();
    }
  });
});
