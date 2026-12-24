import {
  proposeAccessibilityPatch
} from "./accessibility.js";

export type AccessibilityProposal = {
  path: string;
  before: string;
  after: string;
  diff: string;
};

function splitLines(source: string): string[] {
  const lines = source.split("\n");

  if (source.endsWith("\n")) {
    lines.pop();
  }

  return lines;
}

export function createUnifiedDiff(
  path: string,
  before: string,
  after: string
): string {
  if (path !== "index.html" && path !== "apps/web/index.html") {
    throw new Error("Patch path not allowed");
  }

  if (before === after) {
    throw new Error("Empty patch");
  }

  const oldLines = splitLines(before);
  const newLines = splitLines(after);

  if (oldLines.length !== newLines.length) {
    throw new Error("Unsupported multiline repair");
  }

  if (before.endsWith("\n") !== after.endsWith("\n")) {
    throw new Error("Unsupported newline change");
  }

  const changed: number[] = [];

  for (let i = 0; i < oldLines.length; i++) {
    if (oldLines[i] !== newLines[i]) {
      changed.push(i);
    }
  }

  if (changed.length === 0) {
    throw new Error("No supported changes");
  }

  const start = Math.max(0, changed[0] - 3);

  const end = Math.min(
    oldLines.length,
    changed[changed.length - 1] + 4
  );

  const count = end - start;

  const output = [
    `--- a/${path}`,
    `+++ b/${path}`,
    `@@ -${start + 1},${count} +${start + 1},${count} @@`
  ];

  function appendLine(
    prefix: string,
    line: string,
    index: number,
    source: string
  ) {
    output.push(prefix + line);

    if (
      index === oldLines.length - 1 &&
      !source.endsWith("\n")
    ) {
      output.push("\\ No newline at end of file");
    }
  }

  for (let i = start; i < end; i++) {
    if (oldLines[i] === newLines[i]) {
      appendLine(" ", oldLines[i], i, before);
    } else {
      appendLine("-", oldLines[i], i, before);
      appendLine("+", newLines[i], i, after);
    }
  }

  return output.join("\n") + "\n";
}

export function createAccessibilityProposal(
  path: string,
  before: string
): AccessibilityProposal {
  if (path !== "index.html" && path !== "apps/web/index.html") {
    throw new Error("Patch path not allowed");
  }

  const after = proposeAccessibilityPatch(before);

  return {
    path,
    before,
    after,
    diff: createUnifiedDiff(path, before, after)
  };
}
