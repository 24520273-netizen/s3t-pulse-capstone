import {
  readApprovedSource,
  listApprovedFiles
} from "../src/tools/source-access.js";

import {
  auditAccessibility
} from "../src/tools/accessibility.js";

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
  Client,
  StreamableHTTPClientTransport
} from "@modelcontextprotocol/client";

import { createMcpHandler } from "@modelcontextprotocol/server";
import { createServer } from "../src/server.js";

const source = '<img src="logo.svg">';

let root: string;
let client: Client;
let handler: ReturnType<typeof createMcpHandler>;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "lab6-mcp-"));

  await writeFile(join(root, "index.html"), source);
  await writeFile(join(root, ".env"), "TEST_SECRET=fixture-only");

  handler = createMcpHandler(() => createServer(root));

  client = new Client(
    {
      name: "lab6-test-client",
      version: "1.0.0"
    },
    {
      versionNegotiation: {
        mode: {
          pin: "2026-07-28"
        }
      }
    }
  );

  const transport = new StreamableHTTPClientTransport(
    new URL("http://127.0.0.1/mcp"),
    {
      fetch: (url, init) =>
        handler.fetch(new Request(url, init))
    }
  );

  await client.connect(transport);
});

afterEach(async () => {
  try {
    await client?.close();
  } finally {
    try {
      await handler?.close();
    } finally {
      await rm(root, {
        recursive: true,
        force: true
      });
    }
  }
});

describe("Homework 2 - MCP Server Contracts", () => {
  it("negotiates the modern MCP protocol", () => {
    expect(client.getProtocolEra()).toBe("modern");
  });

  it("registers exactly three required tools", async () => {
    const result = await client.listTools();

    expect(result.tools.map(tool => tool.name).sort())
      .toEqual([
        "audit_wcag_route",
        "propose_a11y_patch",
        "scan_env_secrets"
      ]);

    for (const tool of result.tools) {
      expect(tool.description).toBeTruthy();
      expect(tool.inputSchema).toBeDefined();
      expect(tool.outputSchema).toBeDefined();

      expect(tool.annotations?.readOnlyHint)
        .toBe(tool.name !== "propose_a11y_patch");
    }
  });

  it("rejects invalid input through schema validation", async () => {
    const result = await client.callTool({
      name: "propose_a11y_patch",
      arguments: { path: 123 }
    });

    expect(result.isError).toBe(true);
  });

  it.each([
    "list_files",
    "read_source",
    "propose_patch",
    "applyPatch"
  ])("does not expose legacy tool: %s", async name => {
    await expect(
      client.callTool({
        name,
        arguments: {}
      })
    ).rejects.toThrow();
  });

  it("continues serving after an expected error", async () => {
    const rejected = await client.callTool({
      name: "propose_a11y_patch",
      arguments: { path: "../AGENTS.md" }
    });

    expect(rejected.isError).toBe(true);

    const result = await client.callTool({
      name: "scan_env_secrets",
      arguments: {}
    });

    expect(result.isError).not.toBe(true);
    expect(result.structuredContent).toBeDefined();
  });

  it("rejects the legacy path-based audit input", async () => {
    const result = await client.callTool({
      name: "audit_wcag_route",
      arguments: { path: "index.html" }
    });

    expect(result.isError).toBe(true);
  });
});

describe("Internal Source Access Security", () => {
  it("lists only approved source files", async () => {
    expect(await listApprovedFiles(root))
      .toEqual(["index.html"]);
  });

  it("reads permitted source", async () => {
    expect(
      await readApprovedSource(root, "index.html")
    ).toBe(source);
  });

  it.each([
    "../AGENTS.md",
    "../Homework1/README.md",
    ".env",
    "C:\\Windows\\test.txt",
    "/etc/passwd"
  ])("rejects forbidden path: %s", async path => {
    await expect(
      readApprovedSource(root, path)
    ).rejects.toThrow();
  });

  it("rejects a missing source file", async () => {
    await expect(
      readApprovedSource(root, "styles.css")
    ).rejects.toThrow();
  });

  it("detects missing image alt text", () => {
    expect(auditAccessibility(source))
      .toEqual(expect.arrayContaining([
        expect.objectContaining({
          rule: "image-alt"
        })
      ]));
  });

  it("reads approved nested assets", async () => {
    const { mkdir } = await import("node:fs/promises");

    await mkdir(join(root, "assets"));

    await writeFile(
      join(root, "assets", "logo.svg"),
      "<svg></svg>"
    );

    expect(
      await readApprovedSource(root, "assets/logo.svg")
    ).toBe("<svg></svg>");
  });

  it("rejects junctions escaping the demo root", async () => {
    const { symlink } = await import("node:fs/promises");

    const outside = await mkdtemp(
      join(tmpdir(), "hw2-outside-")
    );

    try {
      await writeFile(
        join(outside, "logo.svg"),
        "synthetic-private-fixture"
      );

      await symlink(
        outside,
        join(root, "assets"),
        "junction"
      );

      await expect(
        readApprovedSource(root, "assets/logo.svg")
      ).rejects.toThrow();

    } finally {
      await rm(join(root, "assets"), {
        recursive: true,
        force: true
      });

      await rm(outside, {
        recursive: true,
        force: true
      });
    }
  });
});
describe("Homework 2 - Secret Scanner", () => {
  it("registers scan_env_secrets as a read-only tool", async () => {
    const result = await client.listTools();

    const scanner = result.tools.find(
      tool => tool.name === "scan_env_secrets"
    );

    expect(scanner).toBeDefined();
    expect(scanner?.annotations?.readOnlyHint).toBe(true);
    expect(scanner?.inputSchema).toBeDefined();
    expect(scanner?.outputSchema).toBeDefined();
  });

  it("detects hardcoded secrets using AST inspection", async () => {
    const secret = "synthetic-ast-key-123456789";

    await writeFile(
      join(root, "config.ts"),
      `const config = { apiKey: "${secret}" };`
    );

    const result = await client.callTool({
      name: "scan_env_secrets",
      arguments: {}
    });

    expect(result.isError).not.toBe(true);

    expect(result.structuredContent).toMatchObject({
      scannedFiles: expect.any(Number),
      truncated: false,
      findings: expect.arrayContaining([
        expect.objectContaining({
          path: "config.ts",
          line: 1,
          detector: "ast",
          redacted: "[REDACTED]"
        })
      ])
    });

    expect(JSON.stringify(result)).not.toContain(secret);
  });

  it("detects environment secrets without exposing values", async () => {
    const secret = "synthetic-env-token-123456789";

    await writeFile(
      join(root, ".env"),
      `ACCESS_TOKEN=${secret}`
    );

    const result = await client.callTool({
      name: "scan_env_secrets",
      arguments: {}
    });

    expect(result.isError).not.toBe(true);

    expect(result.structuredContent).toMatchObject({
      findings: expect.arrayContaining([
        expect.objectContaining({
          path: ".env",
          line: 1,
          detector: "regex",
          redacted: "[REDACTED]"
        })
      ])
    });

    expect(JSON.stringify(result)).not.toContain(secret);
  });

  it("does not flag environment variable references as secrets", async () => {
    await writeFile(
      join(root, "safe.ts"),
      "const apiKey = process.env.GEMINI_API_KEY;"
    );

    const result = await client.callTool({
      name: "scan_env_secrets",
      arguments: {}
    });

    expect(result.isError).not.toBe(true);

    expect(result.structuredContent).toMatchObject({
      findings: expect.not.arrayContaining([
        expect.objectContaining({
          path: "safe.ts"
        })
      ])
    });
  });

  it("excludes dependency and generated directories", async () => {
    const { mkdir } = await import("node:fs/promises");

    const excluded = [
      "node_modules",
      ".git",
      "dist",
      "coverage"
    ];

    for (const directory of excluded) {
      await mkdir(join(root, directory));

      await writeFile(
        join(root, directory, ".env"),
        "API_KEY=synthetic-excluded-key-123456"
      );
    }

    const result = await client.callTool({
      name: "scan_env_secrets",
      arguments: {}
    });

    expect(result.isError).not.toBe(true);

    for (const directory of excluded) {
      expect(result.structuredContent).toMatchObject({
        findings: expect.not.arrayContaining([
          expect.objectContaining({
            path: expect.stringContaining(directory + "/")
          })
        ])
      });
    }

    expect(JSON.stringify(result))
      .not.toContain("synthetic-excluded-key-123456");
  });

  it("rejects arbitrary workspace paths", async () => {
    const result = await client.callTool({
      name: "scan_env_secrets",
      arguments: {
        path: ".."
      }
    });

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toBeUndefined();
  });

  it("does not follow junctions or symlinks outside the workspace", async () => {
    const { symlink } = await import("node:fs/promises");

    const outside = await mkdtemp(
      join(tmpdir(), "hw2-secret-outside-")
    );

    const link = join(root, "external");

    try {
      await writeFile(
        join(outside, ".env"),
        "API_KEY=synthetic-private-outside-key"
      );

      await symlink(
        outside,
        link,
        process.platform === "win32" ? "junction" : "dir"
      );

      const result = await client.callTool({
        name: "scan_env_secrets",
        arguments: {}
      });

      expect(result.isError).not.toBe(true);

      expect(result.structuredContent).toMatchObject({
        findings: expect.not.arrayContaining([
          expect.objectContaining({
            path: expect.stringContaining("external/")
          })
        ])
      });

      expect(JSON.stringify(result))
        .not.toContain("synthetic-private-outside-key");
    } finally {
      await rm(link, { force: true });

      await rm(outside, {
        recursive: true,
        force: true
      });
    }
  });

  it("never modifies scanned source files", async () => {
    const original = 'const apiKey = "synthetic-readonly-key";';
    const path = join(root, "readonly.ts");

    await writeFile(path, original);

    const result = await client.callTool({
      name: "scan_env_secrets",
      arguments: {}
    });

    expect(result.isError).not.toBe(true);
    expect(await readFile(path, "utf8")).toBe(original);
  });
});


describe("Homework 2 - Accessibility Patch Tool", () => {
  it("registers propose_a11y_patch as a mutating tool", async () => {
    const result = await client.listTools();

    const patch = result.tools.find(
      tool => tool.name === "propose_a11y_patch"
    );

    expect(patch).toBeDefined();
    expect(patch?.annotations?.readOnlyHint).toBe(false);
    expect(patch?.inputSchema).toBeDefined();
    expect(patch?.outputSchema).toBeDefined();
  });

  it("generates a unified diff without modifying source", async () => {
    const result = await client.callTool({
      name: "propose_a11y_patch",
      arguments: {
        path: "index.html"
      }
    });

    expect(result.isError).not.toBe(true);

    expect(result.structuredContent).toMatchObject({
      path: "index.html",
      before: source,
      after: '<img src="logo.svg" alt="Demo logo">',
      diff: expect.any(String)
    });

    const output = result.structuredContent as {
      diff: string;
    };

    expect(output.diff).toContain("--- a/index.html");
    expect(output.diff).toContain("+++ b/index.html");
    expect(output.diff).toMatch(/@@ -\d+/);
    expect(output.diff).toContain('-<img src="logo.svg">');
    expect(output.diff).toContain(
      '+<img src="logo.svg" alt="Demo logo">'
    );

    expect(await readFile(
      join(root, "index.html"),
      "utf8"
    )).toBe(source);
  });

  it("generates a diff accepted by Git apply", async () => {
    const original = [
      "<html>",
      "<body>",
      '<img src="logo.svg">',
      "</body>",
      "</html>",
      ""
    ].join("\n");

    await writeFile(
      join(root, "index.html"),
      original
    );

    const result = await client.callTool({
      name: "propose_a11y_patch",
      arguments: {
        path: "index.html"
      }
    });

    expect(result.isError).not.toBe(true);

    const output = result.structuredContent as {
      diff: string;
    };

    const { execFileSync } = await import(
      "node:child_process"
    );

    expect(() => {
      execFileSync(
        "git",
        ["apply", "--check", "--no-index", "-"],
        {
          cwd: root,
          input: output.diff,
          stdio: ["pipe", "pipe", "pipe"]
        }
      );
    }).not.toThrow();

    expect(await readFile(
      join(root, "index.html"),
      "utf8"
    )).toBe(original);
  });

  it.each([
    "../Homework1/README.md",
    "../AGENTS.md",
    ".env",
    "C:\\Windows\\test.txt",
    "/etc/passwd"
  ])("rejects forbidden patch path: %s", async path => {
    const result = await client.callTool({
      name: "propose_a11y_patch",
      arguments: { path }
    });

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toBeUndefined();

    expect(await readFile(
      join(root, "index.html"),
      "utf8"
    )).toBe(source);
  });

  it("rejects model-supplied approval flags", async () => {
    const result = await client.callTool({
      name: "propose_a11y_patch",
      arguments: {
        path: "index.html",
        approved: true
      }
    });

    expect(result.isError).toBe(true);

    expect(await readFile(
      join(root, "index.html"),
      "utf8"
    )).toBe(source);
  });

  it("rejects unsupported repairs without changing source", async () => {
    const repaired =
      '<img src="logo.svg" alt="Demo logo">';

    await writeFile(
      join(root, "index.html"),
      repaired
    );

    const result = await client.callTool({
      name: "propose_a11y_patch",
      arguments: {
        path: "index.html"
      }
    });

    expect(result.isError).toBe(true);

    expect(await readFile(
      join(root, "index.html"),
      "utf8"
    )).toBe(repaired);
  });
});
