import { createServer as createHttpServer } from "node:http";

import {
  createMcpHandler
} from "@modelcontextprotocol/server";

import {
  toNodeHandler,
  localhostHostValidation,
  localhostOriginValidation
} from "@modelcontextprotocol/node";

import { createServer } from "../server.js";

export function createHttpTransport(
  demoRoot: string, options: { auditOrigin?: string } = {}) {
  const handler = createMcpHandler(
    () => createServer(demoRoot, options)
  );

  const nodeHandler = toNodeHandler(handler);

  const validateHost = localhostHostValidation();

  const validateOrigin = localhostOriginValidation();

  const server = createHttpServer((req, res) => {
    if (!validateHost(req, res)) {
      return;
    }

    if (!validateOrigin(req, res)) {
      return;
    }

    if (req.url !== "/mcp") {
      res.writeHead(404, {
        "Content-Type": "application/json"
      });

      res.end(JSON.stringify({
        error: "Not found"
      }));

      return;
    }

    void nodeHandler(req, res).catch(() => {
      console.error("MCP HTTP request failed");

      if (!res.headersSent) {
        res.writeHead(500, {
          "Content-Type": "application/json"
        });

        res.end(JSON.stringify({
          error: "Internal server error"
        }));
      } else {
        res.destroy();
      }
    });
  });

  server.once("close", () => {
    void handler.close().catch(() => {
      console.error("MCP handler shutdown failed");
    });
  });

  return server;
}

export async function startHttpTransport(
  demoRoot: string,
  port = 3002, options: { auditOrigin?: string } = {}
) {
  const server = createHttpTransport(demoRoot, options);

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);

    server.listen(port, "127.0.0.1", () => {
      server.removeListener("error", reject);
      resolve();
    });
  });

  return server;
}
