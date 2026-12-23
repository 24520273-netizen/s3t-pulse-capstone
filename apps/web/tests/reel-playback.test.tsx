// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { ReelCard } from "../src/components/ReelCard";
import { demoReels } from "../../api/src/data/reels";

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", undefined);
  vi.spyOn(HTMLMediaElement.prototype, "play")
    .mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause")
    .mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Reel playback lifecycle", () => {
  it("supports playback controls and pauses on unmount", async () => {
    const user = userEvent.setup();
    const reel = demoReels[0];
    const { unmount } = render(<ReelCard reel={reel} />);

    await user.click(screen.getByRole("button", {
      name: `Play video: ${reel.title}`
    }));

    expect(await screen.findByRole("button", {
      name: `Pause video: ${reel.title}`
    })).toBeVisible();

    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();

    unmount();

    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
  });

  it("handles a rejected play request", async () => {
    vi.mocked(HTMLMediaElement.prototype.play)
      .mockRejectedValue(new Error("Playback denied"));

    const user = userEvent.setup();
    const reel = demoReels[0];

    render(<ReelCard reel={reel} />);

    await user.click(screen.getByRole("button", {
      name: `Play video: ${reel.title}`
    }));

    expect(await screen.findByRole("status"))
      .toHaveTextContent("Playback blocked or unavailable");

    expect(screen.getByRole("button", {
      name: `Play video: ${reel.title}`
    })).toBeVisible();
  });
});
