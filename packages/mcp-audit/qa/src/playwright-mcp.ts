import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";

import { Client } from "@modelcontextprotocol/client";

import {
  StdioClientTransport
} from "@modelcontextprotocol/client/stdio";

export type BrowserInspection = {
  protocol: string;
  snapshot: string;
  includesLayoutBoxes: boolean;
};

export async function inspectWithPlaywright(
  url: string
): Promise<BrowserInspection> {
  const target = new URL(url);

  if (
    target.protocol !== "http:" ||
    target.hostname !== "127.0.0.1" ||
    target.username ||
    target.password ||
    !target.port
  ) {
    throw new Error("Browser target not allowed");
  }

  const client = new Client(
    {
      name: "lab6-playwright-qa",
      version: "1.0.0"
    },
    {
      versionNegotiation: {
        mode: "auto"
      }
    }
  );

  const transport = new StdioClientTransport({
    command: process.execPath,

    args: [
      join(dirname(createRequire(import.meta.url).resolve("@playwright/mcp/package.json")), "cli.js"),
      "--headless",
      "--isolated",
      "--browser", "chrome",
      "--allowed-origins", target.origin
    ],

    cwd: tmpdir(),
    stderr: "pipe"
  });

  try {
    await client.connect(transport);

    const registered = await client.listTools();

    const navigateTool = registered.tools.find(
      tool => tool.name === "browser_navigate"
    );

    const snapshotTool = registered.tools.find(
      tool => tool.name === "browser_snapshot"
    );

    if (!navigateTool || !snapshotTool) {
      throw new Error("Required browser tools unavailable");
    }

    const navigation = await client.callTool({
      name: "browser_navigate",
      arguments: { url: target.href }
    });

    if (navigation.isError) {
      throw new Error(
        "Browser navigation failed: " +
        JSON.stringify(navigation.content)
      );
    }

    const supportsBoxes = Object.hasOwn(
      snapshotTool.inputSchema.properties ?? {},
      "boxes"
    );

    const result = await client.callTool({
      name: "browser_snapshot",
      arguments: supportsBoxes
        ? { boxes: true }
        : {}
    });

    if (result.isError) {
      throw new Error(
        "Browser snapshot failed: " +
        JSON.stringify(result.content)
      );
    }

    const snapshot = result.content
      .flatMap(part =>
        part.type === "text" ? [part.text] : []
      )
      .join("\n");

    if (!snapshot.trim()) {
      throw new Error("Empty accessibility snapshot");
    }

    return {
      protocol: client.getProtocolEra() ?? "unknown",
      snapshot,
      includesLayoutBoxes: supportsBoxes
    };

  } finally {
    await client.close();
  }
}
