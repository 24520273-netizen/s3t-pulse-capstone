import { describe, it, expect, vi } from "vitest";
import { createPusherPublisher } from "../src/realtime.js";

const mocks = vi.hoisted(() => ({
  constructor: vi.fn(),
  trigger: vi.fn().mockResolvedValue(undefined)
}));

vi.mock("pusher", () => ({
  default: class {
    constructor(options: unknown) {
      mocks.constructor(options);
    }

    trigger = mocks.trigger;
  }
}));

const config = {
  PUSHER_APP_ID: "test-app",
  PUSHER_KEY: "test-key",
  PUSHER_SECRET: "test-secret",
  PUSHER_CLUSTER: "ap1"
};

describe("Pusher Backend SDK", () => {
  it("disables realtime when configuration is absent", () => {
    expect(createPusherPublisher({})).toBeUndefined();
    expect(mocks.constructor).not.toHaveBeenCalled();
  });

  it("rejects incomplete configuration", () => {
    expect(() => createPusherPublisher({
      PUSHER_KEY: "test-key"
    })).toThrow("Incomplete Pusher configuration");
  });

  it("broadcasts serialized post metadata over TLS", async () => {
    const publish = createPusherPublisher(config);

    expect(publish).toBeTypeOf("function");

    expect(mocks.constructor).toHaveBeenCalledWith({
      appId: "test-app",
      key: "test-key",
      secret: "test-secret",
      cluster: "ap1",
      useTLS: true
    });

    await publish?.({
      _id: "post-1",
      authorUid: "user-1",
      mediaUrl: "https://example.com/image.png",
      caption: "Realtime evidence",
      createdAt: new Date("2026-12-16T04:00:00.000Z"),
      updatedAt: new Date("2026-12-16T04:00:00.000Z")
    });

    expect(mocks.trigger).toHaveBeenCalledExactlyOnceWith(
      "s3t-pulse-evidence",
      "post-created",
      {
        _id: "post-1",
        authorUid: "user-1",
        mediaUrl: "https://example.com/image.png",
        caption: "Realtime evidence",
        createdAt: "2026-12-16T04:00:00.000Z",
        updatedAt: "2026-12-16T04:00:00.000Z"
      }
    );
  });
});
