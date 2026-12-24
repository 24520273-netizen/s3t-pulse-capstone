import { createServer } from "node:http";

import {
  serveDemo
} from "./demo-handler.js";

export async function startDemoServer(
  demoRoot: string,
  port = 5174
) {
  const server = createServer((req, res) => {
    void serveDemo(demoRoot, req, res);
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);

    server.listen(port, "127.0.0.1", () => {
      server.removeListener("error", reject);
      resolve();
    });
  });

  return server;
}
