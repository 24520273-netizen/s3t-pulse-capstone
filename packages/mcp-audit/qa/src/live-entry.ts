import { config } from "dotenv";
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createInterface } from "node:readline/promises";
import type { AddressInfo } from "node:net";
import { capstoneRoot } from "../../server/src/workspace.js";
import { createGeminiClients } from "../../agent/src/gemini.js";
import { connectDeveloperMcp } from "../../agent/src/mcp-client.js";
import { startHttpTransport } from "../../server/src/transports/http.js";
import { startDemoServer } from "./demo-server.js";
import { runSelfHealing } from "./self-healing.js";
import { classifyLiveFailure } from "./live-diagnostics.js";

const workspace = capstoneRoot();
config({ path: join(workspace, "packages/mcp-audit/.env") });
const evidence = join(workspace, "evidence/step14");
await mkdir(evidence, { recursive: true });
if (!process.env.GEMINI_API_KEY?.trim() || !process.env.GEMINI_MODEL?.trim()) {
  await writeFile(join(evidence, "live-preflight.json"), JSON.stringify({ recordedAt: new Date().toISOString(), status: "BLOCKED", reason: "GEMINI_API_KEY and GEMINI_MODEL are required; no model call, mock fallback or file mutation was performed." }, null, 2) + "\n");
  console.error("Live verification blocked: configure GEMINI_API_KEY and GEMINI_MODEL in packages/mcp-audit/.env or the process environment. Do not paste credentials into chat.");
  process.exitCode = 1;
} else {
  await writeFile(join(evidence, "live-preflight.json"), JSON.stringify({ recordedAt: new Date().toISOString(), status: "READY", apiKeyConfigured: true, modelConfigured: true }, null, 2) + "\n");
  const clients = createGeminiClients();
  const root = await mkdtemp(join(tmpdir(), "s3t-qa-live-"));
  let demo: Awaited<ReturnType<typeof startDemoServer>> | undefined;
  let server: Awaited<ReturnType<typeof startHttpTransport>> | undefined;
  let connection: Awaited<ReturnType<typeof connectDeveloperMcp>> | undefined;
  let terminal: ReturnType<typeof createInterface> | undefined;
  let stage = "fixture-startup";
  try {
    await cp(join(workspace, "packages/mcp-audit/fixtures/a11y"), root, { recursive: true });
    demo = await startDemoServer(root, 0);
    const url = `http://127.0.0.1:${(demo.address() as AddressInfo).port}`;
    server = await startHttpTransport(root, 0, { auditOrigin: url });
    connection = await connectDeveloperMcp(`http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`);
    stage = "browser-and-model-workflow";
    const prompt = createInterface({ input: process.stdin, output: process.stderr });
    terminal = prompt;
    const result = await runSelfHealing({ root, url, model: clients.model, mcp: connection.call,
      decide: async request => {
        stage = "human-approval";
        await writeFile(join(evidence, "live-pending.json"), JSON.stringify({ recordedAt: new Date().toISOString(), status: "AWAITING_HUMAN", request }, null, 2) + "\n");
        console.error("Human approval required. Only an isolated temporary fixture may change.");
        console.error(request.patch.diff);
        const answer = await prompt.question(`Type approve ${request.id} to apply this exact patch, or deny: `);
        await writeFile(join(evidence, "live-pending.json"), JSON.stringify({ recordedAt: new Date().toISOString(), status: "DECIDED", decision: answer.trim() === `approve ${request.id}` ? "approve" : "deny", approvalId: request.id }, null, 2) + "\n");
        return answer.trim() === `approve ${request.id}` ? "approve" : "deny";
      }
    });
    await writeFile(join(evidence, "live-session.json"), JSON.stringify({ recordedAt: new Date().toISOString(), verification: "Live Gemini model, real MCP/Playwright and terminal human decision", protocol: connection.protocol, result }, null, 2) + "\n");
    console.error(`Live verification result: ${result.status}; ${result.steps} model steps.`);
  } catch (error) {
    const failure = { recordedAt: new Date().toISOString(), status: "FAIL", stage, ...classifyLiveFailure(error), reason: "Live workflow did not complete; no PASS is claimed. Raw SDK errors withheld to protect credentials." };
    await writeFile(join(evidence, "live-session.json"), JSON.stringify(failure, null, 2) + "\n");
    console.error(JSON.stringify(failure));
    process.exitCode = 1;
  } finally {
    terminal?.close();
    await connection?.close();
    for (const service of [server, demo]) {
      if (!service) continue;
      await new Promise<void>(resolve => { service.close(() => resolve()); service.closeAllConnections(); });
    }
    await rm(root, { recursive: true, force: true });
  }
}
