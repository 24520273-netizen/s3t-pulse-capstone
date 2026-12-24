import { describe, it, expect, vi } from "vitest";

import {
  MAX_STEPS,
  createAgentSession
} from "../src/loop.js";

describe("Homework 2 - Agent Step Limit", () => {
  it("configures a maximum of 15 steps", () => {
    expect(MAX_STEPS).toBe(15);
  });

  it("stops after exactly 15 steps", async () => {
    const execute = vi.fn(
      async () => "continue" as const
    );

    const session = createAgentSession(execute);

    expect(await session.run()).toEqual({
      status: "step-limit",
      steps: 15
    });

    expect(execute).toHaveBeenCalledTimes(15);
  });

  it("preserves the cumulative limit after approval", async () => {
    const session = createAgentSession(
      async step => step === 10
        ? "approval-required"
        : "continue"
    );

    expect(await session.run()).toEqual({
      status: "awaiting-approval",
      steps: 10
    });

    expect(await session.resume("approve")).toEqual({
      status: "step-limit",
      steps: 15
    });
  });

  it("does not allow approval continuation beyond the limit", async () => {
    const session = createAgentSession(
      async step => step === 15
        ? "approval-required"
        : "continue"
    );

    expect(await session.run()).toEqual({
      status: "step-limit",
      steps: 15
    });

    await expect(
      session.resume("approve")
    ).rejects.toThrow();
  });
});
