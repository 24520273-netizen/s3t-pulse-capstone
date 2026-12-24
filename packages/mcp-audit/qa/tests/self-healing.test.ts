import { createDeterministicQaModel } from "./qa-model.js";
import { describe, it, expect } from "vitest";
import {
  mkdtemp, cp, readFile, rm
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import type { AddressInfo } from "node:net";

import {
  startDemoServer
} from "../src/demo-server.js";

import {
  startHttpTransport
} from "../../server/src/transports/http.js";

import {
  connectDeveloperMcp
} from "../../agent/src/mcp-client.js";

import {
  runSelfHealing
} from "../src/self-healing.js";

describe("Self-healing QA workflow", () => {
  it.each(["approve", "deny"] as const)(
    "respects the user decision: %s",
    async decision => {
      const root = await mkdtemp(
        join(tmpdir(), "lab6-healing-")
      );

      await cp(resolve("packages/mcp-audit/fixtures/a11y"), root, {
        recursive: true
      });

      const file = join(root, "index.html");
      const original = await readFile(file, "utf8");

      const demo = await startDemoServer(root, 0);


      const demoPort =
        (demo.address() as AddressInfo).port;

      const mcp = await startHttpTransport(root, 0, {
      auditOrigin: `http://127.0.0.1:${demoPort}`
    });

    const mcpPort =
        (mcp.address() as AddressInfo).port;

      const connection = await connectDeveloperMcp(
        `http://127.0.0.1:${mcpPort}/mcp`
      );

      const calls: string[] = [];
      let approvalCount = 0;

      try {
        const result = await runSelfHealing({
          model: createDeterministicQaModel(`http://127.0.0.1:${demoPort}`),
          root,
          url: `http://127.0.0.1:${demoPort}`,

          mcp: async (name, args) => {
            calls.push(name);
            return connection.call(name, args);
          },

          decide: async request => {
            approvalCount++;

            expect(request.patch.path)
              .toBe("index.html");

            expect(request.patch.before)
              .toBe(original);

            expect(await readFile(file, "utf8"))
              .toBe(original);

            return decision;
          }
        });

        expect(approvalCount).toBe(1);

        expect(calls).toEqual([
          "audit_wcag_route",
          "propose_a11y_patch",
          "audit_wcag_route"
        ]);

        expect(result.steps)
          .toBeLessThanOrEqual(15);

        expect(result.before.snapshot)
          .not.toMatch(/(?:img|image)\s+"Demo logo"/);

        if (decision === "approve") {
          expect(result.status).toBe("repaired");
          expect(result.violationsBefore).toBe(1);
          expect(result.violationsAfter).toBe(0);

          expect(await readFile(file, "utf8"))
            .toBe(result.patch.after);

          expect(result.after.snapshot)
            .toMatch(/(?:img|image)\s+"Demo logo"/);
        } else {
          expect(result.status).toBe("denied");
          expect(result.violationsBefore).toBe(1);
          expect(result.violationsAfter).toBe(1);

          expect(await readFile(file, "utf8"))
            .toBe(original);

          expect(result.after.snapshot)
            .not.toMatch(/(?:img|image)\s+"Demo logo"/);
        }
      } finally {
        await connection.close();

        for (const server of [demo, mcp]) {
          await new Promise<void>(resolve => {
            server.close(() => resolve());
            server.closeAllConnections();
          });
        }

        await rm(root, {
          recursive: true,
          force: true
        });
      }
    },
    180000
  );
});
