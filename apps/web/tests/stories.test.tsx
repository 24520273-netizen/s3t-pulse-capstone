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
  cleanup
} from "@testing-library/react";

import { App } from "../src/App";

const posts = [
  {
    _id: "story-1",
    authorUid: "user-1",
    mediaUrl: "https://example.com/story-1.png",
    caption: "First incident",
    createdAt: "2026-12-16T04:00:00.000Z",
    updatedAt: "2026-12-16T04:00:00.000Z"
  },
  {
    _id: "story-2",
    authorUid: "user-2",
    mediaUrl: "https://example.com/story-2.png",
    caption: "Second incident",
    createdAt: "2026-12-16T03:00:00.000Z",
    updatedAt: "2026-12-16T03:00:00.000Z"
  }
];

function setup(data: unknown = posts) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json(data))
  );

  render(<App auth={null} mockMode={false} />);
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Homework 1 - Incident Stories Carousel", () => {
  it("renders the first incident story", async () => {
    setup();

    const carousel = await screen.findByRole("region", {
      name: "Incident Stories Carousel"
    });

    const image = await within(carousel).findByRole("img");

    expect(image.getAttribute("src"))
      .toBe(posts[0].mediaUrl);

    expect(carousel.textContent).toContain("user-1");
    expect(carousel.textContent).toContain("1 / 2");
  });

  it("supports accessible previous and next navigation", async () => {
    setup();

    const carousel = await screen.findByRole("region", {
      name: "Incident Stories Carousel"
    });

    await within(carousel).findByRole("img");

    const previous = within(carousel).getByRole("button", {
      name: "Previous Story"
    }) as HTMLButtonElement;

    const next = within(carousel).getByRole("button", {
      name: "Next Story"
    }) as HTMLButtonElement;

    expect(previous.disabled).toBe(true);
    expect(next.disabled).toBe(false);

    fireEvent.click(next);

    expect(
      within(carousel).getByRole("img").getAttribute("src")
    ).toBe(posts[1].mediaUrl);

    expect(carousel.textContent).toContain("2 / 2");
    expect(next.disabled).toBe(true);
    expect(previous.disabled).toBe(false);

    fireEvent.click(previous);

    expect(
      within(carousel).getByRole("img").getAttribute("src")
    ).toBe(posts[0].mediaUrl);
  });

  it("shows an empty state when no stories exist", async () => {
    setup([]);

    const carousel = await screen.findByRole("region", {
      name: "Incident Stories Carousel"
    });

    expect(
      await within(carousel).findByText("No stories yet.")
    ).toBeTruthy();

    expect(
      within(carousel).queryAllByRole("img")
    ).toHaveLength(0);

    expect(
      within(carousel).queryAllByRole("button")
    ).toHaveLength(0);
  });
});
