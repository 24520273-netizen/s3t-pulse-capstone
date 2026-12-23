// @vitest-environment jsdom

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { createMockAuth } from "../src/auth";
import { ClientAuthProvider } from "../src/context/ClientAuthContext";
import { EndorseButton } from "../src/components/EndorseButton";
import {
  endorseReel,
  EndorsementRequestError
} from "../src/services/endorsements";
import { demoReels } from "../../api/src/data/reels";

vi.mock("../src/services/endorsements", async importOriginal => {
  const actual =
    await importOriginal<typeof import("../src/services/endorsements")>();

  return {
    ...actual,
    endorseReel: vi.fn()
  };
});

const send = vi.mocked(endorseReel);
const reel = demoReels[0];

beforeEach(() => {
  send.mockReset();
});
afterEach(cleanup);

function renderButton() {
  render(
    <ClientAuthProvider auth={createMockAuth()}>
      <EndorseButton reel={reel} />
    </ClientAuthProvider>
  );
}

describe("Endorsement button", () => {
  it("shows the authoritative count and blocks repeated submission", async () => {
    send.mockResolvedValue({
      ...reel,
      endorsements: 1
    });

    const user = userEvent.setup();
    renderButton();

    const button = await screen.findByRole("button", {
      name: `Endorse reel: ${reel.title}`
    });

    await user.click(button);

    expect(await screen.findByText("Endorsements: 1"))
      .toBeVisible();

    expect(button).toBeDisabled();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("handles a duplicate without inventing another increment", async () => {
    send.mockRejectedValue(new EndorsementRequestError(409));

    const user = userEvent.setup();
    renderButton();

    const button = await screen.findByRole("button", {
      name: `Endorse reel: ${reel.title}`
    });

    await user.click(button);

    expect(await screen.findByRole("status"))
      .toHaveTextContent("Already endorsed this reel.");

    expect(screen.getByText("Endorsements: 0")).toBeVisible();
    expect(button).toBeDisabled();
  });
});
