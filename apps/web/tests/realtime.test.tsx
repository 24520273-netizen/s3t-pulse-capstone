// @vitest-environment jsdom

import {
  describe,
  it,
  expect,
  vi,
  afterEach
} from "vitest";

import {
  render,
  screen,
  within,
  cleanup,
  act
} from "@testing-library/react";

import { App } from "../src/App";

const existing = {
  _id: "existing-post",
  authorUid: "user-1",
  mediaUrl: "https://example.com/existing.png",
  caption: "Existing evidence",
  createdAt: "2026-12-16T03:00:00.000Z",
  updatedAt: "2026-12-16T03:00:00.000Z"
};

const incoming = {
  ...existing,
  _id: "realtime-post",
  caption: "Realtime evidence",
  createdAt: "2026-12-16T04:00:00.000Z",
  updatedAt: "2026-12-16T04:00:00.000Z"
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function setup(delayed = false) {
  let handler:
    ((data: unknown) => void) | undefined;

  let resolveFeed:
    ((response: Response) => void) | undefined;

  const unsubscribe = vi.fn();

  const subscribeToPosts = vi.fn(
    (callback: (data: unknown) => void) => {
      handler = callback;
      return unsubscribe;
    }
  );

  const fetcher = vi.fn(() =>
    delayed
      ? new Promise<Response>(resolve => {
          resolveFeed = resolve;
        })
      : Promise.resolve(Response.json([existing]))
  );

  vi.stubGlobal("fetch", fetcher);

  const { unmount } = render(
    <App
      auth={null}
      mockMode={false}
      subscribeToPosts={subscribeToPosts}
    />
  );

  const feed = screen.getByRole("region", {
    name: "Social Evidence Feed"
  });

  return {
    feed,
    fetcher,
    unsubscribe,
    subscribeToPosts,
    unmount,
    emit(data: unknown) {
      handler?.(data);
    },
    finishLoading(data: unknown) {
      resolveFeed?.(Response.json(data));
    }
  };
}

describe("Homework 1 - Frontend Realtime", () => {
  it("merges incoming posts without refetching or duplicating", async () => {
    const result = setup();

    await within(result.feed)
      .findByText("Existing evidence");

    expect(result.subscribeToPosts)
      .toHaveBeenCalledTimes(1);

    act(() => {
      result.emit(incoming);
      result.emit(incoming);
    });

    expect(
      within(result.feed).getAllByRole("article")
    ).toHaveLength(2);

    expect(
      within(result.feed).getAllByText("Realtime evidence")
    ).toHaveLength(1);

    expect(
      within(result.feed).getAllByRole("article")[0]
        .textContent
    ).toContain("Realtime evidence");

    expect(result.fetcher)
      .toHaveBeenCalledTimes(1);
  });

  it("rejects malformed realtime events", async () => {
    const result = setup();

    await within(result.feed)
      .findByText("Existing evidence");

    expect(result.subscribeToPosts)
      .toHaveBeenCalledTimes(1);

    act(() => {
      result.emit({
        ...incoming,
        createdAt: "invalid-date"
      });
    });

    expect(
      within(result.feed).getAllByRole("article")
    ).toHaveLength(1);

    expect(result.fetcher)
      .toHaveBeenCalledTimes(1);
  });

  it("preserves events received before initial feed loading finishes", async () => {
    const result = setup(true);

    expect(result.subscribeToPosts)
      .toHaveBeenCalledTimes(1);

    act(() => {
      result.emit(incoming);
    });

    await act(async () => {
      result.finishLoading([existing]);
    });

    expect(
      within(result.feed).getAllByRole("article")
    ).toHaveLength(2);

    expect(
      within(result.feed).getByText("Realtime evidence")
    ).toBeTruthy();
  });

  it("cleans up realtime subscriptions on unmount", async () => {
    const result = setup();

    await within(result.feed)
      .findByText("Existing evidence");

    expect(result.subscribeToPosts)
      .toHaveBeenCalledTimes(1);

    result.unmount();

    expect(result.unsubscribe)
      .toHaveBeenCalledTimes(1);
  });
});
