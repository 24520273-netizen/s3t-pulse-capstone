import type {
  IncomingMessage,
  ServerResponse
} from "node:http";

import {
  readApprovedSource
} from "../../server/src/tools/source-access.js";

const routes: Record<string, {
  file: string;
  type: string;
}> = {
  "/": {
    file: "index.html",
    type: "text/html"
  },
  "/styles.css": {
    file: "styles.css",
    type: "text/css"
  },
  "/app.js": {
    file: "app.js",
    type: "application/javascript"
  },
  "/logo.svg": {
    file: "assets/logo.svg",
    type: "image/svg+xml"
  }
};

export async function serveDemo(
  demoRoot: string,
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, {
      Allow: "GET, HEAD"
    });

    res.end("Method not allowed");
    return;
  }

  const path = req.url ?? "/";

  if (!Object.hasOwn(routes, path)) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  const route = routes[path];

  try {
    const source = await readApprovedSource(
      demoRoot,
      route.file
    );

    res.writeHead(200, {
      "Content-Type": `${route.type}; charset=utf-8`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Length": Buffer.byteLength(source)
    });

    res.end(
      req.method === "HEAD" ? undefined : source
    );
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}
