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
  fireEvent,
  cleanup,
  act,
  waitFor
} from "@testing-library/react";

import { App } from "../src/App";
import { createMockAuth } from "../src/auth";
import * as upload from "../src/upload";

const existingPost = {
  _id: "existing-post",
  authorUid: "user-2",
  mediaUrl: "https://example.com/existing.png",
  caption: "Existing evidence",
  createdAt: "2026-12-16T03:00:00.000Z",
  updatedAt: "2026-12-16T03:00:00.000Z"
};

const confirmedPost = {
  _id: "confirmed-post",
  authorUid: "mock-user",
  mediaUrl: "https://example.com/confirmed.png",
  caption: "New evidence",
  createdAt: "2026-12-16T04:00:00.000Z",
  updatedAt: "2026-12-16T04:00:00.000Z"
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function setup() {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json([existingPost])
    )
  );

  const createObjectURL = vi.fn(
    () => "blob:optimistic-preview"
  );

  const revokeObjectURL = vi.fn();

  vi.stubGlobal(
    "URL",
    Object.assign(class extends URL {}, {
      createObjectURL,
      revokeObjectURL
    })
  );

  let resolvePost:
    ((post: upload.PostRecord) => void) | undefined;

  let rejectPost:
    ((error: Error) => void) | undefined;

  const publish = vi.spyOn(upload, "publishPost")
    .mockImplementation(() => {
      return new Promise((resolve, reject) => {
        resolvePost = resolve;
        rejectPost = reject;
      });
    });

  let realtimeHandler: ((data: unknown) => void) | undefined;

  const { unmount } = render(
    <App
      auth={createMockAuth()}
      mockMode={true}
      subscribeToPosts={callback => {
        realtimeHandler = callback;
        return () => {};
      }}
    />
  );

  const feed = screen.getByRole("region", {
    name: "Social Evidence Feed"
  });

  await within(feed).findByText("Existing evidence");

  const input = await screen.findByLabelText("Image", {
    exact: true
  });

  fireEvent.change(input, {
    target: {
      files: [
        new File(["image"], "test.png", {
          type: "image/png"
        })
      ]
    }
  });

  fireEvent.change(screen.getByLabelText("Caption"), {
    target: { value: "New evidence" }
  });

  const button = screen.getByRole("button", {
    name: "Publish"
  }) as HTMLButtonElement;

  expect(button.disabled).toBe(false);

  const form = input.closest("form");

  if (!form) {
    throw new Error("Upload form not found");
  }

  fireEvent.submit(form);

  await waitFor(() => {
    expect(publish).toHaveBeenCalledTimes(1);
  });

  return {
    feed,
    unmount,
    emit: (data: unknown) => realtimeHandler?.(data),
    createObjectURL,
    revokeObjectURL,
    resolve: () => resolvePost?.(confirmedPost),
    reject: () => rejectPost?.(
      new Error("Publication failed")
    )
  };
}

describe("Homework 1 - Optimistic UI", () => {
  it("shows a pending post before server confirmation", async () => {
    const { feed } = await setup();

    expect(
      within(feed).getByText("New evidence")
    ).toBeTruthy();

    expect(
      within(feed).getByText("Publishing...")
    ).toBeTruthy();

    expect(
      within(feed).getAllByRole("article")
    ).toHaveLength(2);
  });

  it("reconciles the pending post with the server response", async () => {
    const { feed, resolve } = await setup();

    expect(
      within(feed).getByText("Publishing...")
    ).toBeTruthy();

    await act(async () => {
      resolve();
    });

    expect(
      within(feed).queryByText("Publishing...")
    ).toBeNull();

    expect(
      within(feed).getAllByRole("article")
    ).toHaveLength(2);

    expect(
      within(feed).getAllByText("New evidence")
    ).toHaveLength(1);

    expect(
      within(feed).getByText("Existing evidence")
    ).toBeTruthy();

    const images = within(feed).getAllByRole("img");

    expect(
      images.some(image =>
        image.getAttribute("src") === confirmedPost.mediaUrl
      )
    ).toBe(true);
  });

  it("rolls back a failed post without removing existing posts", async () => {
    const { feed, reject } = await setup();

    expect(
      within(feed).getByText("New evidence")
    ).toBeTruthy();

    await act(async () => {
      reject();
    });

    expect(
      within(feed).queryByText("New evidence")
    ).toBeNull();

    expect(
      within(feed).getByText("Existing evidence")
    ).toBeTruthy();

    expect(
      within(feed).getAllByRole("article")
    ).toHaveLength(1);

    expect(
      screen.getByRole("alert").textContent
    ).toContain("Publication failed");
  });
});

describe("Optimistic Preview Cleanup", () => {
  it.each(["resolve", "reject"] as const)(
    "releases the preview after publication: %s",
    async outcome => {
      const result = await setup();

      expect(result.createObjectURL)
        .toHaveBeenCalledTimes(1);

      expect(result.revokeObjectURL)
        .not.toHaveBeenCalled();

      await act(async () => {
        result[outcome]();
      });

      expect(result.revokeObjectURL)
        .toHaveBeenCalledTimes(1);

      expect(result.revokeObjectURL)
        .toHaveBeenCalledWith("blob:optimistic-preview");
    }
  );

  it("releases the pending preview on unmount", async () => {
    const result = await setup();

    result.unmount();

    expect(result.revokeObjectURL)
      .toHaveBeenCalledTimes(1);

    expect(result.revokeObjectURL)
      .toHaveBeenCalledWith("blob:optimistic-preview");
  });
});

describe("Optimistic UI and Realtime Reconciliation", () => {
  it("deduplicates when realtime arrives before API confirmation", async () => {
    const result = await setup();

    expect(
      within(result.feed).getByText("Publishing...")
    ).toBeTruthy();

    act(() => {
      result.emit(confirmedPost);
    });

    await act(async () => {
      result.resolve();
    });

    expect(
      within(result.feed).queryByText("Publishing...")
    ).toBeNull();

    expect(
      within(result.feed).getAllByText("New evidence")
    ).toHaveLength(1);

    expect(
      within(result.feed).getAllByRole("article")
    ).toHaveLength(2);

    expect(
      within(result.feed).getByText("Existing evidence")
    ).toBeTruthy();

    act(() => {
      result.emit(confirmedPost);
    });

    expect(
      within(result.feed).getAllByRole("article")
    ).toHaveLength(2);
  });
});
