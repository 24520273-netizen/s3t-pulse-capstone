import ts from "typescript";

import {
  lstat,
  open,
  opendir,
  realpath
} from "node:fs/promises";

import { constants } from "node:fs";

import {
  basename,
  extname,
  isAbsolute,
  join,
  relative,
  sep
} from "node:path";

const MAX_FILE_SIZE = 256 * 1024;
const MAX_TOTAL_BYTES = 4 * 1024 * 1024;
const MAX_FILES = 200;
const MAX_ENTRIES = 2000;
const MAX_FINDINGS = 200;
const MAX_DEPTH = 20;

const EXCLUDED = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "coverage",
  "test-results",
  "playwright-report",
  ".next",
  ".cache",
  "evidence"
]);

const SOURCE_EXTENSIONS = new Set([
  ".ts", ".tsx", ".js", ".jsx",
  ".mts", ".cts", ".mjs", ".cjs"
]);

const CONFIG_EXTENSIONS = new Set([
  ".json", ".yaml", ".yml",
  ".toml", ".ini", ".conf",
  ".properties", ".html",
  ".xml", ".cfg"
]);

export type SecretFinding = {
  path: string;
  line: number;
  rule: "hardcoded-secret" |
    "exposed-token" |
    "unsafe-env-config";
  detector: "ast" | "regex";
  redacted: "[REDACTED]";
};

export type ScanResult = {
  scannedFiles: number;
  findings: SecretFinding[];
  truncated: boolean;
};

function isSensitiveName(name: string): boolean {
  const normalized = name
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase();

  return /apikey|accesstoken|authtoken|refreshtoken|clientsecret|privatekey|password|passwd|secret|token|authorization/.test(
    normalized
  );
}

function isConcreteValue(value: string): boolean {
  const clean = value.trim();

  if (clean.length < 4) {
    return false;
  }

  return !/^(?:your[-_ ]|replace[-_ ]|change[-_ ]|placeholder|example[-_ ]|<|\$\{|\$env:|process\.env|import\.meta\.env|null$|undefined$)/i.test(
    clean
  );
}

function isSourceFile(path: string): boolean {
  return SOURCE_EXTENSIONS.has(
    extname(path).toLowerCase()
  );
}

function isScannable(path: string): boolean {
  const name = basename(path).toLowerCase();

  if (name === "package-lock.json") {
    return false;
  }

  return (
    /^\.env(?:\.|$)/.test(name) ||
    name === ".npmrc" ||
    isSourceFile(path) ||
    CONFIG_EXTENSIONS.has(extname(path).toLowerCase())
  );
}

function astFindings(
  path: string,
  source: string
): SecretFinding[] {
  const findings: SecretFinding[] = [];

  const file = ts.createSourceFile(
    path,
    source,
    ts.ScriptTarget.Latest,
    true
  );

  function inspect(
    name: string,
    value: ts.Expression | undefined,
    node: ts.Node
  ) {
    if (
      !value ||
      !isSensitiveName(name) ||
      !ts.isStringLiteralLike(value) ||
      !isConcreteValue(value.text)
    ) {
      return;
    }

    const position =
      file.getLineAndCharacterOfPosition(
        node.getStart(file)
      );

    findings.push({
      path,
      line: position.line + 1,
      rule: "hardcoded-secret",
      detector: "ast",
      redacted: "[REDACTED]"
    });
  }

  function visit(node: ts.Node) {
    if (findings.length > MAX_FINDINGS) {
      return;
    }

    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name)
    ) {
      inspect(
        node.name.text,
        node.initializer,
        node
      );
    }

    if (
      ts.isPropertyAssignment(node) &&
      (
        ts.isIdentifier(node.name) ||
        ts.isStringLiteral(node.name)
      )
    ) {
      inspect(
        node.name.text,
        node.initializer,
        node
      );
    }

    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind ===
        ts.SyntaxKind.EqualsToken
    ) {
      if (ts.isIdentifier(node.left)) {
        inspect(node.left.text, node.right, node);
      }

      if (ts.isPropertyAccessExpression(node.left)) {
        inspect(
          node.left.name.text,
          node.right,
          node
        );
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(file);

  return findings;
}

function regexFindings(
  path: string,
  source: string
): SecretFinding[] {
  const findings: SecretFinding[] = [];

  const signatures = [
    /\bAIza[A-Za-z0-9_-]{35}\b/,
    /\bAKIA[A-Z0-9]{16}\b/,
    /\bgh[pousr]_[A-Za-z0-9]{20,}\b/,
    /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/,
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /\bBearer\s+[A-Za-z0-9._~-]{12,}/i
  ];

  const lines = source.split(/\r?\n/);

  for (const [index, line] of lines.entries()) {
    if (findings.length > MAX_FINDINGS) {
      break;
    }

    if (/^\s*(?:#|\/\/)/.test(line)) {
      continue;
    }

    if (!isSourceFile(path)) {
      const assignment = line.match(
        /^\s*(?:export\s+)?["']?([\w.-]+)["']?\s*[:=]\s*(.*?)\s*,?\s*$/
      );

      if (assignment) {
        const name = assignment[1];
        const value = assignment[2]
          .replace(/^["']|["']$/g, "")
          .trim();

        if (
          isSensitiveName(name) &&
          isConcreteValue(value)
        ) {
          findings.push({
            path,
            line: index + 1,
            rule: /^(?:VITE_|NEXT_PUBLIC_|PUBLIC_|REACT_APP_)/i.test(name)
              ? "unsafe-env-config"
              : "hardcoded-secret",
            detector: "regex",
            redacted: "[REDACTED]"
          });
        }
      }
    }

    if (signatures.some(pattern => pattern.test(line))) {
      findings.push({
        path,
        line: index + 1,
        rule: "exposed-token",
        detector: "regex",
        redacted: "[REDACTED]"
      });
    }
  }

  return findings;
}

function isInside(root: string, target: string) {
  const rel = relative(root, target);

  return (
    rel !== ".." &&
    !rel.startsWith(`..${sep}`) &&
    !isAbsolute(rel)
  );
}

export async function scanSecrets(
  workspace: string
): Promise<ScanResult> {
  const rootInfo = await lstat(workspace);

  if (
    rootInfo.isSymbolicLink() ||
    !rootInfo.isDirectory()
  ) {
    throw new Error("Invalid scan workspace");
  }

  const root = await realpath(workspace);

  const result: ScanResult = {
    scannedFiles: 0,
    findings: [],
    truncated: false
  };

  const seen = new Set<string>();

  let entries = 0;
  let totalBytes = 0;
  let stopped = false;

  function add(finding: SecretFinding) {
    const key = [
      finding.path,
      finding.line,
      finding.rule
    ].join(":");

    if (seen.has(key)) {
      return;
    }

    if (result.findings.length >= MAX_FINDINGS) {
      result.truncated = true;
      stopped = true;
      return;
    }

    seen.add(key);
    result.findings.push(finding);
  }

  async function scanFile(target: string) {
    try {
      const info = await lstat(target);

      if (
        info.isSymbolicLink() ||
        !info.isFile() ||
        info.nlink > 1
      ) {
        return;
      }

      const resolved = await realpath(target);

      if (!isInside(root, resolved)) {
        return;
      }

      if (
        info.size > MAX_FILE_SIZE ||
        totalBytes + info.size > MAX_TOTAL_BYTES
      ) {
        result.truncated = true;
        return;
      }

      const flags = constants.O_RDONLY |
        (process.platform === "win32"
          ? 0
          : constants.O_NOFOLLOW);

      const handle = await open(resolved, flags);

      try {
        const opened = await handle.stat();

        if (
          !opened.isFile() ||
          opened.nlink > 1 ||
          opened.ino !== info.ino ||
          opened.dev !== info.dev ||
          opened.size > MAX_FILE_SIZE
        ) {
          result.truncated = true;
          return;
        }

        const buffer = Buffer.alloc(MAX_FILE_SIZE + 1);

        const { bytesRead } = await handle.read(
          buffer,
          0,
          buffer.length,
          0
        );

        if (
          bytesRead > MAX_FILE_SIZE ||
          totalBytes + bytesRead > MAX_TOTAL_BYTES
        ) {
          result.truncated = true;
          return;
        }

        totalBytes += bytesRead;

        const source = buffer
          .subarray(0, bytesRead)
          .toString("utf8");

        if (source.includes("\0")) {
          return;
        }

        result.scannedFiles++;

        const path = relative(root, resolved)
          .split(sep)
          .join("/");

        if (isSourceFile(path)) {
          for (const finding of astFindings(path, source)) {
            add(finding);
          }
        }

        for (const finding of regexFindings(path, source)) {
          add(finding);
        }
      } finally {
        await handle.close();
      }
    } catch {
      result.truncated = true;
    }
  }

  async function walk(
    directory: string,
    depth: number
  ): Promise<void> {
    if (depth > MAX_DEPTH) {
      result.truncated = true;
      return;
    }

    const info = await lstat(directory);

    if (
      info.isSymbolicLink() ||
      !info.isDirectory()
    ) {
      return;
    }

    const resolved = await realpath(directory);

    if (!isInside(root, resolved)) {
      return;
    }

    const handle = await opendir(resolved);

    for await (const entry of handle) {
      entries++;

      if (
        stopped ||
        entries > MAX_ENTRIES ||
        result.scannedFiles >= MAX_FILES
      ) {
        result.truncated = true;
        stopped = true;
        break;
      }

      if (
        entry.isSymbolicLink() ||
        EXCLUDED.has(entry.name.toLowerCase())
      ) {
        continue;
      }

      const target = join(resolved, entry.name);

      if (entry.isDirectory()) {
        await walk(target, depth + 1);
      } else if (
        entry.isFile() &&
        isScannable(target)
      ) {
        await scanFile(target);
      }
    }
  }

  await walk(root, 0);

  return result;
}
