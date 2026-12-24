import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach
} from "vitest";

import {
  mkdtemp,
  writeFile,
  readFile,
  rm
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  createA11yApprovalGate
} from "../src/approval.js";

import {
  createAccessibilityProposal
} from "../../server/src/tools/a11y-patch.js";

const original = '<img src="logo.svg">';

let root: string;
let file: string;
let now: number;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "hw2-approval-"));
  file = join(root, "index.html");
  now = 1000;

  await writeFile(file, original);
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true
  });
});

function setup() {
  return {
    gate: createA11yApprovalGate(root, {
      now: () => now,
      ttlMs: 60000
    }),
    proposal: createAccessibilityProposal(
      "index.html",
      original
    )
  };
}

describe("Homework 2 - Accessibility Approval Boundary", () => {
  it("applies only an explicitly approved proposal", async () => {
    const { gate, proposal } = setup();

    const request = await gate.propose(proposal);

    expect(request.patch.diff).toBe(proposal.diff);

    expect(await readFile(file, "utf8"))
      .toBe(original);

    await expect(
      gate.apply(request.id, proposal)
    ).rejects.toThrow();

    expect(await readFile(file, "utf8"))
      .toBe(original);

    await gate.decide(request.id, "approve");

    await gate.apply(request.id, proposal);

    expect(await readFile(file, "utf8"))
      .toBe(proposal.after);
  });

  it("preserves source when approval is denied", async () => {
    const { gate, proposal } = setup();

    const request = await gate.propose(proposal);

    await gate.decide(request.id, "deny");

    await expect(
      gate.apply(request.id, proposal)
    ).rejects.toThrow();

    expect(await readFile(file, "utf8"))
      .toBe(original);
  });

  it("rejects a forged approval ID", async () => {
    const { gate, proposal } = setup();

    await expect(
      gate.apply("fake-approval-id", proposal)
    ).rejects.toThrow();

    expect(await readFile(file, "utf8"))
      .toBe(original);
  });

  it("rejects an invalid unified diff", async () => {
    const { gate, proposal } = setup();

    await expect(
      gate.propose({
        ...proposal,
        diff: "INVALID PATCH"
      })
    ).rejects.toThrow();

    expect(await readFile(file, "utf8"))
      .toBe(original);
  });

  it("rejects modified diffs after approval", async () => {
    const { gate, proposal } = setup();

    const request = await gate.propose(proposal);

    await gate.decide(request.id, "approve");

    await expect(
      gate.apply(request.id, {
        ...proposal,
        diff: proposal.diff + "unexpected change"
      })
    ).rejects.toThrow();

    expect(await readFile(file, "utf8"))
      .toBe(original);
  });

  it("rejects unauthorized source modifications", async () => {
    const { gate, proposal } = setup();

    await expect(
      gate.propose({
        ...proposal,
        after: "<script>unexpectedChange()</script>"
      })
    ).rejects.toThrow();

    expect(await readFile(file, "utf8"))
      .toBe(original);
  });

  it("rejects path traversal", async () => {
    const { gate, proposal } = setup();

    await expect(
      gate.propose({
        ...proposal,
        path: "../index.html"
      })
    ).rejects.toThrow();

    expect(await readFile(file, "utf8"))
      .toBe(original);
  });

  it("rejects expired approval", async () => {
    const { gate, proposal } = setup();

    const request = await gate.propose(proposal);

    await gate.decide(request.id, "approve");

    now += 60001;

    await expect(
      gate.apply(request.id, proposal)
    ).rejects.toThrow();

    expect(await readFile(file, "utf8"))
      .toBe(original);
  });

  it("rejects approval replay", async () => {
    const { gate, proposal } = setup();

    const request = await gate.propose(proposal);

    await gate.decide(request.id, "approve");
    await gate.apply(request.id, proposal);

    await expect(
      gate.apply(request.id, proposal)
    ).rejects.toThrow();

    expect(await readFile(file, "utf8"))
      .toBe(proposal.after);
  });

  it("rejects stale source after approval", async () => {
    const { gate, proposal } = setup();

    const request = await gate.propose(proposal);

    await gate.decide(request.id, "approve");

    const changed = original + "<p>Updated</p>";

    await writeFile(file, changed);

    await expect(
      gate.apply(request.id, proposal)
    ).rejects.toThrow();

    expect(await readFile(file, "utf8"))
      .toBe(changed);
  });
});
