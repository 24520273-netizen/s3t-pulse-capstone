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
  fireEvent,
  cleanup
} from "@testing-library/react";

import { App } from "../src/App";

const post = {
  _id: "post-1",
  authorUid: "user-1",
  mediaUrl: "https://example.com/evidence.png",
  caption: "Incident evidence",
  createdAt: "2026-12-16T04:00:00.000Z",
  updatedAt: "2026-12-16T04:00:00.000Z"
};

function mockFeed(data: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json(data))
  );
}

function renderApp() {
  return render(
    <App auth={null} mockMode={false} />
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Homework 1 - Social Evidence Feed", () => {
  it("shows loading without an incorrect empty state", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {}))
    );

    renderApp();

    expect(
      screen.getByText(/loading evidence/i)
    ).toBeTruthy();

    expect(
      screen.queryByText(/no posts yet/i)
    ).toBeNull();
  });

  it("shows an empty state after loading completes", async () => {
    mockFeed([]);
    renderApp();

    expect(
      await screen.findByText(/no posts yet/i)
    ).toBeTruthy();

    expect(
      screen.getByRole("heading", {
        name: "Social Evidence Feed"
      })
    ).toBeTruthy();
  });

  it("renders evidence metadata and an accessible verify button", async () => {
    mockFeed([post]);
    renderApp();

    await screen.findByText(post.caption);

    const card = screen.getByRole("article");

    expect(card.textContent).toContain(post.authorUid);

    expect(
      card.querySelector("img")?.getAttribute("src")
    ).toBe(post.mediaUrl);

    expect(
      card.querySelector("time")?.getAttribute("datetime")
    ).toBe(post.createdAt);

    const button = screen.getByRole("button", {
      name: /verify evidence/i
    });

    expect(button.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(button);

    expect(button.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(button);

    expect(button.getAttribute("aria-pressed")).toBe("false");
  });

  it("rejects malformed feed records", async () => {
    mockFeed([
      {
        ...post,
        createdAt: "invalid-date"
      }
    ]);

    renderApp();

    expect(
      await screen.findByRole("alert")
    ).toBeTruthy();

    expect(
      screen.queryAllByRole("article")
    ).toHaveLength(0);
  });

  it("deduplicates feed records by stable ID", async () => {
    mockFeed([post, post]);
    renderApp();

    await screen.findByText(post.caption);

    expect(
      screen.getAllByRole("article")
    ).toHaveLength(1);
  });
});
