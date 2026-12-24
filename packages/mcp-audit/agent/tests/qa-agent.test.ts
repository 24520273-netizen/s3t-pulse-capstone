import {
  createAccessibilityProposal
} from "../../server/src/tools/a11y-patch.js";



import {
  describe, it, expect,
  beforeEach, afterEach, vi
} from "vitest";

import { MockLanguageModelV4 } from "ai/test";

import {
  mkdtemp,
  writeFile,
  readFile,
  rm
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

import { createQaAgent } from "../src/qa-agent.js";

const patch = createAccessibilityProposal(
  "index.html",
  '<img src="logo.svg">'
);

const scanResult = {
  scannedFiles: 1,
  findings: [],
  truncated: false
};

const usage = {
  inputTokens: {
    total: 10,
    noCache: 10,
    cacheRead: undefined,
    cacheWrite: undefined
  },
  outputTokens: {
    total: 10,
    text: 10,
    reasoning: undefined
  }
};

function toolCall(
  name: string,
  input: unknown,
  id: string
) {
  return {
    content: [{
      type: "tool-call" as const,
      toolCallType: "function" as const,
      toolCallId: id,
      toolName: name,
      input: JSON.stringify(input)
    }],
    finishReason: {
      unified: "tool-calls" as const,
      raw: undefined
    },
    usage,
    warnings: []
  };
}

function completed() {
  return {
    content: [{
      type: "text" as const,
      text: "QA completed"
    }],
    finishReason: {
      unified: "stop" as const,
      raw: undefined
    },
    usage,
    warnings: []
  };
}

let root: string;

beforeEach(async () => {
  root = await mkdtemp(
    join(tmpdir(), "lab6-ai-sdk-")
  );

  await writeFile(
    join(root, patch.path),
    patch.before
  );
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true
  });
});

function readSource() {
  return readFile(
    join(root, patch.path),
    "utf8"
  );
}

function patchModel() {
  let calls = 0;

  return new MockLanguageModelV4({
    doGenerate: async () => {
      calls++;

      return calls === 1
        ? toolCall("propose_a11y_patch", { path: patch.path }, "patch-1")
        : completed();
    }
  });
}

describe("AI SDK ToolLoopAgent integration", () => {
  it("limits real SDK execution to 15 steps", async () => {
    let calls = 0;

    const model = new MockLanguageModelV4({
      doGenerate: async () => {
        calls++;

        return toolCall(
          "scan_env_secrets",
          {},
          `call-${calls}`
        );
      }
    });

    const mcp = vi.fn(async (name: string) => name === "propose_a11y_patch" ? patch : scanResult);

    const session = createQaAgent(model, root, mcp);

    const result = await session.run("Inspect demo");

    expect(result.status).toBe("step-limit");
    expect(result.steps).toBe(15);
    expect(calls).toBe(15);
  });

  it("pauses before executing a mutating tool", async () => {
    const session = createQaAgent(
      patchModel(),
      root,
      async () => patch
    );

    const result = await session.run("Repair image");

    expect(result.status).toBe("awaiting-approval");
    expect(await readSource()).toBe(patch.before);
  });

  it("executes the patch only after approval", async () => {
    const session = createQaAgent(
      patchModel(),
      root,
      async () => patch
    );

    await session.run("Repair image");

    const result = await session.resume("approve");

    expect(result.status).toBe("completed");
    expect(await readSource()).toBe(patch.after);
    expect(result.steps).toBeLessThanOrEqual(15);
  });

  it("does not modify source after denial", async () => {
    const session = createQaAgent(
      patchModel(),
      root,
      async () => patch
    );

    await session.run("Repair image");

    const result = await session.resume("deny");

    expect(result.status).toBe("denied");
    expect(await readSource()).toBe(patch.before);

    await expect(
      session.resume("approve")
    ).rejects.toThrow(/approval/i);
  });

  it("preserves the step budget after approval", async () => {
    let calls = 0;

    const model = new MockLanguageModelV4({
      doGenerate: async () => {
        calls++;

        if (calls === 10) {
          return toolCall(
            "propose_a11y_patch", { path: patch.path },
            "patch-budget"
          );
        }

        return toolCall(
          "scan_env_secrets",
          {},
          `call-${calls}`
        );
      }
    });

    const session = createQaAgent(
      model,
      root,
      async (name: string) => name === "propose_a11y_patch" ? patch : scanResult
    );

    const paused = await session.run("Repair demo");

    expect(paused.status).toBe("awaiting-approval");
    expect(paused.steps).toBe(10);

    const result = await session.resume("approve");

    expect(result.status).toBe("step-limit");
    expect(result.steps).toBe(15);
    expect(calls).toBe(15);
    expect(await readSource()).toBe(patch.after);
  });
});




describe("Homework 2 - Agent Security", () => {
  it("rejects an invalid patch returned by MCP", async () => {
    const session = createQaAgent(
      patchModel(),
      root,
      async () => ({
        ...patch,
        diff: "INVALID PATCH"
      })
    );

    await expect(
      session.run("Repair image")
    ).rejects.toThrow();

    expect(await readSource()).toBe(patch.before);
  });

  it("returns the exact unified diff for human review", async () => {
    const session = createQaAgent(
      patchModel(),
      root,
      async () => patch
    );

    const result = await session.run("Repair image");

    expect(result).toMatchObject({
      status: "awaiting-approval",
      approval: {
        patch
      }
    });

    expect(await readSource()).toBe(patch.before);
  });
});
