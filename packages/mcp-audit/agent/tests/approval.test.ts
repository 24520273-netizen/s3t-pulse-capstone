import {
  describe, it, expect,
  beforeEach, afterEach
} from "vitest";

import {
  mkdtemp, writeFile, readFile, rm
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  createApprovalGate,
  type ApprovalGate
} from "../src/approval.js";

const patch = {
  path: "index.html",
  before: '<img src="logo.svg">',
  after: '<img src="logo.svg" alt="Demo logo">'
};

let root: string;
let now: number;
let gate: ApprovalGate;

beforeEach(async () => {
  root = await mkdtemp(
    join(tmpdir(), "lab6-approval-")
  );

  await writeFile(
    join(root, patch.path),
    patch.before
  );

  now = 1000;

  gate = createApprovalGate(root, {
    now: () => now,
    ttlMs: 60000
  });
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

describe("Human-in-the-Loop Approval", () => {
  it("does not modify files when proposing a patch", async () => {
    await gate.propose(patch);

    expect(await readSource()).toBe(patch.before);
  });

  it("blocks unapproved mutations", async () => {
    const request = await gate.propose(patch);

    await expect(
      gate.apply(request.id, patch)
    ).rejects.toThrow(/approval|not approved/i);

    expect(await readSource()).toBe(patch.before);
  });

  it("applies explicitly approved patches", async () => {
    const request = await gate.propose(patch);

    await gate.decide(request.id, "approve");
    await gate.apply(request.id, patch);

    expect(await readSource()).toBe(patch.after);
  });

  it("preserves source when approval is denied", async () => {
    const request = await gate.propose(patch);

    await gate.decide(request.id, "deny");

    await expect(
      gate.apply(request.id, patch)
    ).rejects.toThrow(/denied|not approved/i);

    expect(await readSource()).toBe(patch.before);
  });

  it("rejects modified patches after approval", async () => {
    const request = await gate.propose(patch);

    await gate.decide(request.id, "approve");

    await expect(
      gate.apply(request.id, {
        ...patch,
        after: "Unexpected replacement"
      })
    ).rejects.toThrow(/modified|mismatch|changed/i);

    expect(await readSource()).toBe(patch.before);
  });

  it("rejects approval replay", async () => {
    const request = await gate.propose(patch);

    await gate.decide(request.id, "approve");
    await gate.apply(request.id, patch);

    await expect(
      gate.apply(request.id, patch)
    ).rejects.toThrow(/used|replay|consumed/i);

    expect(await readSource()).toBe(patch.after);
  });

  it("rejects expired approvals", async () => {
    const request = await gate.propose(patch);

    await gate.decide(request.id, "approve");

    now += 61000;

    await expect(
      gate.apply(request.id, patch)
    ).rejects.toThrow(/expired/i);

    expect(await readSource()).toBe(patch.before);
  });

  it("rejects stale source content", async () => {
    const request = await gate.propose(patch);

    await gate.decide(request.id, "approve");

    await writeFile(
      join(root, patch.path),
      "External change"
    );

    await expect(
      gate.apply(request.id, patch)
    ).rejects.toThrow(/stale|changed|mismatch/i);

    expect(await readSource()).toBe("External change");
  });

  it.each([
    "../AGENTS.md",
    "../Exercise1/README.md",
    ".env",
    "C:\\Windows\\test.txt"
  ])("rejects forbidden patch path: %s", async path => {
    await expect(
      gate.propose({ ...patch, path })
    ).rejects.toThrow(/denied|forbidden|invalid|not allowed/i);
  });
});
