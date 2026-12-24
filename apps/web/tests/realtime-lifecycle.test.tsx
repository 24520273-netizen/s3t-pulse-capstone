// @vitest-environment jsdom

import { StrictMode, useEffect } from "react";
import {
  afterEach,
  describe,
  expect,
  it,
  vi
} from "vitest";
import {
  cleanup,
  render,
  waitFor
} from "@testing-library/react";
import {
  deferEffectResource
} from "../src/hooks/deferEffectResource";

afterEach(() => {
  cleanup();
});

function Probe({
  setup
}: {
  setup: () => () => void;
}) {
  useEffect(() => deferEffectResource(setup), [setup]);
  return null;
}

describe("Realtime resource lifecycle", () => {
  it("does not create a resource cancelled before setup", async () => {
    const setup = vi.fn(() => vi.fn());

    const dispose = deferEffectResource(setup);
    dispose();

    await Promise.resolve();

    expect(setup).not.toHaveBeenCalled();
  });

  it("creates one live resource under StrictMode", async () => {
    const release = vi.fn();
    const setup = vi.fn(() => release);

    const view = render(
      <StrictMode>
        <Probe setup={setup} />
      </StrictMode>
    );

    await waitFor(() => {
      expect(setup).toHaveBeenCalledTimes(1);
    });

    expect(release).not.toHaveBeenCalled();

    view.unmount();

    expect(release).toHaveBeenCalledTimes(1);
  });

  it("releases a started resource exactly once", async () => {
    const release = vi.fn();
    const setup = vi.fn(() => release);

    const dispose = deferEffectResource(setup);

    await Promise.resolve();

    expect(setup).toHaveBeenCalledTimes(1);

    dispose();
    dispose();

    expect(release).toHaveBeenCalledTimes(1);
  });
});
