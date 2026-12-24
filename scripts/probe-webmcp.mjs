/* global process, console, fetch, setTimeout, window, document, navigator */
import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const base = "http://127.0.0.1:5184";
const web = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "apps/web", "--config", "apps/web/vite.config.ts", "--port", "5184", "--strictPort"], { stdio: "pipe", windowsHide: true });
const api = spawn(process.execPath, ["apps/api/dist/index.js"], { stdio: "pipe", windowsHide: true });
const results = [];
try {
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    try { const response = await fetch(`${base}/llms.txt`); if (response.ok) { ready = true; break; } } catch { /* startup */ }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  if (!ready) throw new Error("Web server startup failed");
  let apiReady = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    try { const response = await fetch("http://127.0.0.1:3101/api/v2/dossiers/himass"); if (response.ok) { apiReady = true; break; } } catch { /* startup */ }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  if (!apiReady) throw new Error("Live API startup failed; no mock fallback is used");
  for (const flags of [[], ["--enable-experimental-web-platform-features", "--enable-features=WebMCP"]]) {
    const browser = await chromium.launch({ headless: true, args: flags });
    try {
      const page = await browser.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto(`${base}/unsupported-probe`);
      await page.getByRole("heading", { name: "Page not found" }).waitFor();
      const capability = await page.evaluate(() => ({
        secureContext: window.isSecureContext,
        toolManager: typeof window.toolManager?.registerTool,
        documentModelContext: typeof document.modelContext?.registerTool,
        legacyNavigatorModelContext: typeof navigator.modelContext?.registerTool,
        documentMethods: document.modelContext ? Object.getOwnPropertyNames(Object.getPrototypeOf(document.modelContext)) : [],
        documentTestingMethods: document.modelContextTesting ? Object.getOwnPropertyNames(Object.getPrototypeOf(document.modelContextTesting)) : [],
        navigatorTestingMethods: navigator.modelContextTesting ? Object.getOwnPropertyNames(Object.getPrototypeOf(navigator.modelContextTesting)) : [],
        toolSource: typeof window.ToolSource
      }));
      const status = await page.getByRole("complementary", { name: "Browser assistant" }).innerText();
      const discovery = await page.evaluate(async () => {
        if (typeof document.modelContext?.getTools !== "function") return { available: false };
        try {
          const tools = await document.modelContext.getTools();
          const tool = tools.find(tool => tool.name === "compareBanTimeline");
          let readExecution;
          try { readExecution = { result: await document.modelContext.executeTool(tool, { dossierId: "himass" }) }; }
          catch (error) { readExecution = { error: error.name, message: error.message }; }
          const response = await fetch("/api/v2/reels");
          const body = await response.json();
          const telemetryExecution = body.reels?.length ? await document.modelContext.executeTool(tools.find(tool => tool.name === "queryEvidenceTelemetry"), { reelId: body.reels[0]._id }) : null;
          return { available: true, tools: tools.map(tool => ({ name: tool.name, keys: Object.keys(tool), methods: Object.getOwnPropertyNames(Object.getPrototypeOf(tool)) })), readExecution, telemetryExecution };
        } catch (error) { return { available: false, error: error.name }; }
      });
      if (discovery.available) {
        assert.deepEqual(discovery.tools.map(tool => tool.name).sort(), ["compareBanTimeline", "draftCommunityAppeal", "queryEvidenceTelemetry"]);
        assert.equal(JSON.parse(discovery.readExecution.result).data.dossier.id, "himass");
        assert.equal(JSON.parse(discovery.telemetryExecution).data.reel.sourceType, "synthetic");
      }
      assert.equal(errors.length, 0);
      await page.screenshot({ path: `evidence/step12/native-probe-${flags.length ? "experimental" : "default"}.png`, fullPage: true });
      results.push({ flags, browserVersion: browser.version(), capability, discovery, status, pageErrors: errors });
    } finally { await browser.close(); }
  }
  writeFileSync("evidence/step12/native-probe.json", JSON.stringify({ recordedAt: new Date().toISOString(), verification: "Actual browser capability detection; no injected runtime, no mocked native API", results }, null, 2) + "\n");
  console.log(JSON.stringify(results));
} finally { web.kill(); api.kill(); }
