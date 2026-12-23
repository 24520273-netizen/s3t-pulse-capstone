// @vitest-environment jsdom

import { it, expect, vi, afterEach } from "vitest";

import {
  render,
  screen,
  fireEvent,
  cleanup,
  act,
  waitFor
} from "@testing-library/react";

import { App } from "../src/App";
import { createMockAuth } from "../src/auth";
import * as upload from "../src/upload";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("displays upload progress and removes it after publication", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json([]))
  );

  vi.stubGlobal(
    "URL",
    Object.assign(class extends URL {}, {
      createObjectURL: vi.fn(() => "blob:progress-preview"),
      revokeObjectURL: vi.fn()
    })
  );

  const post = {
    _id: "progress-post",
    authorUid: "mock-user",
    mediaUrl: "https://example.com/image.png",
    caption: "Progress test",
    createdAt: "2026-12-16T04:00:00.000Z",
    updatedAt: "2026-12-16T04:00:00.000Z"
  };

  let reportProgress:
    ((percent: number | null) => void) | undefined;

  let complete:
    ((value: upload.PostRecord) => void) | undefined;

  const publish = vi.spyOn(upload, "publishPost")
    .mockImplementation(input => {
      reportProgress = input.onProgress;

      return new Promise(resolve => {
        complete = resolve;
      });
    });

  render(
    <App auth={createMockAuth()} mockMode={true} />
  );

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
    target: { value: "Progress test" }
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

  const progress = screen.getByRole("progressbar");

  expect(progress.getAttribute("value")).toBeNull();
  expect(reportProgress).toBeTypeOf("function");

  act(() => {
    reportProgress?.(75);
  });

  expect(progress.getAttribute("value")).toBe("75");
  expect(screen.getByText("75%")).toBeTruthy();

  await act(async () => {
    complete?.(post);
  });

  expect(
    screen.queryByRole("progressbar")
  ).toBeNull();

  expect(
    screen.getByText("Post published successfully.")
  ).toBeTruthy();
});
