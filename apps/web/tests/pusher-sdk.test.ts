// @vitest-environment jsdom

import { describe, it, expect, vi } from "vitest";
import { createPostSubscriber } from "../src/realtime";

const mocks = vi.hoisted(() => {
  const bind = vi.fn();
  const unbind = vi.fn();

  return {
    constructor: vi.fn(),
    bind,
    unbind,
    subscribe: vi.fn(() => ({ bind, unbind })),
    unsubscribe: vi.fn(),
    disconnect: vi.fn()
  };
});

vi.mock("pusher-js", () => ({
  default: class {
    constructor(key: string, options: unknown) {
      mocks.constructor(key, options);
    }

    subscribe = mocks.subscribe;
    unsubscribe = mocks.unsubscribe;
    disconnect = mocks.disconnect;
  }
}));

describe("Pusher Frontend SDK", () => {
  it("does not connect without configuration", () => {
    expect(createPostSubscriber()).toBeUndefined();
    expect(mocks.constructor).not.toHaveBeenCalled();
  });

  it("subscribes and fully releases realtime resources", () => {
    const subscribe = createPostSubscriber(
      "test-key",
      "ap1"
    );

    expect(subscribe).toBeTypeOf("function");

    const handler = vi.fn();
    const cleanup = subscribe?.(handler);

    expect(mocks.constructor).toHaveBeenCalledWith(
      "test-key",
      {
        cluster: "ap1",
        forceTLS: true
      }
    );

    expect(mocks.subscribe).toHaveBeenCalledWith(
      "s3t-pulse-evidence"
    );

    expect(mocks.bind).toHaveBeenCalledWith(
      "post-created",
      handler
    );

    cleanup?.();

    const readyBinding = mocks.bind.mock.calls.find(
      ([event]) => event === "pusher:subscription_succeeded"
    );

    expect(readyBinding).toBeDefined();
    expect(readyBinding?.[1]).toBeTypeOf("function");

    expect(mocks.bind).toHaveBeenCalledTimes(2);
    expect(mocks.unbind).toHaveBeenCalledTimes(2);

    expect(mocks.unbind.mock.calls)
      .toEqual(mocks.bind.mock.calls);

    expect(mocks.unsubscribe).toHaveBeenCalledExactlyOnceWith(
      "s3t-pulse-evidence"
    );

    expect(mocks.disconnect).toHaveBeenCalledTimes(1);
  });
});
