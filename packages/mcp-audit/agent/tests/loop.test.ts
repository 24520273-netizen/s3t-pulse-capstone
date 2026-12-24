import { describe, it, expect, vi } from "vitest";

import {
  createAgentSession,
  type StepOutcome
} from "../src/loop.js";

describe("Bounded Agent Loop", () => {
  it("never exceeds 15 steps", async () => {
    const step = vi.fn(
      async (): Promise<StepOutcome> => "continue"
    );

    const result = await createAgentSession(step).run();

    expect(result.status).toBe("step-limit");
    expect(result.steps).toBe(15);
    expect(step).toHaveBeenCalledTimes(15);
  });

  it("stops when the task is completed", async () => {
    const step = vi.fn(
      async (): Promise<StepOutcome> => "complete"
    );

    const result = await createAgentSession(step).run();

    expect(result.status).toBe("completed");
    expect(result.steps).toBe(1);
    expect(step).toHaveBeenCalledTimes(1);
  });

  it("pauses when approval is required", async () => {
    const step = vi.fn(
      async (): Promise<StepOutcome> =>
        "approval-required"
    );

    const result = await createAgentSession(step).run();

    expect(result.status).toBe("awaiting-approval");
    expect(result.steps).toBe(1);
    expect(step).toHaveBeenCalledTimes(1);
  });

  it("stops when the user denies approval", async () => {
    const step = vi.fn(
      async (): Promise<StepOutcome> =>
        "approval-required"
    );

    const session = createAgentSession(step);

    await session.run();

    const result = await session.resume("deny");

    expect(result.status).toBe("denied");
    expect(step).toHaveBeenCalledTimes(1);
  });

  it("preserves the cumulative step limit after approval", async () => {
    const step = vi.fn(
      async (n: number): Promise<StepOutcome> =>
        n === 10 ? "approval-required" : "continue"
    );

    const session = createAgentSession(step);

    const paused = await session.run();

    expect(paused.status).toBe("awaiting-approval");
    expect(paused.steps).toBe(10);

    const result = await session.resume("approve");

    expect(result.status).toBe("step-limit");
    expect(result.steps).toBe(15);
    expect(step).toHaveBeenCalledTimes(15);
  });

  it("does not restart a completed session", async () => {
    const step = vi.fn(
      async (): Promise<StepOutcome> => "complete"
    );

    const session = createAgentSession(step);

    await session.run();
    await session.run();

    expect(step).toHaveBeenCalledTimes(1);
  });

  it("supports cancellation", async () => {
    const controller = new AbortController();

    controller.abort();

    const step = vi.fn(
      async (): Promise<StepOutcome> => "continue"
    );

    const result = await createAgentSession(step)
      .run(controller.signal);

    expect(result.status).toBe("cancelled");
    expect(result.steps).toBe(0);
    expect(step).not.toHaveBeenCalled();
  });
});
