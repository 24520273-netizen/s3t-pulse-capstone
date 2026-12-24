import { expect, test } from "@playwright/test";

test("browser tools register, read HTTP data, reject then confirm a local draft (injected WebMCP runtime)", async ({ page }) => {
  const errors: string[] = [];
  const writes: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => { if (!["GET", "HEAD"].includes(request.method())) writes.push(request.url()); });
  await page.addInitScript(() => {
    const tools = new Map<string, { execute(input: unknown, options: { signal: AbortSignal }): Promise<unknown> }>();
    Object.defineProperty(window, "toolManager", { configurable: true, value: {
      registerTool(tool: { name: string; execute(input: unknown, options: { signal: AbortSignal }): Promise<unknown> }, { signal }: { signal: AbortSignal }) {
        tools.set(tool.name, tool);
        signal.addEventListener("abort", () => { if (tools.get(tool.name) === tool) tools.delete(tool.name); }, { once: true });
        return Promise.resolve();
      }
    } });
    Object.assign(window, { testBrowserTools: tools });
  });
  await page.route("**/api/v2/dossiers/himass", route => route.fulfill({ json: {
    simulated: true, serverTimeMs: Date.now(), dossier: {
      id: "himass", playerName: "Himass", caseId: "DEMO-001", category: "Sample", reviewStage: "Review", status: "Pending", summary: "Fictional teaching dossier.", evidence: ["Teaching evidence"]
    }
  } }));
  await page.goto("/dossier/himass");
  await expect(page.getByText("Browser WebMCP: registered.")).toBeVisible();
  const call = (name: string, input: unknown) => page.evaluate(async ({ name, input }) => {
    const harness = window as Window & { testBrowserTools?: Map<string, { execute(input: unknown, options: { signal: AbortSignal }): Promise<unknown> }> };
    return harness.testBrowserTools!.get(name)!.execute(input, { signal: new AbortController().signal });
  }, { name, input });
  expect(await call("compareBanTimeline", { dossierId: "himass" })).toMatchObject({ ok: true, data: { timestampComparisonAvailable: false } });
  const draft = { dossierId: "himass", reason: "procedural", description: "Academic demonstration request for a fictional case review.", evidenceReference: "https://example.com" };
  page.once("dialog", dialog => dialog.dismiss());
  expect(await call("draftCommunityAppeal", draft)).toMatchObject({ ok: false, status: "rejected" });
  await expect(page.getByRole("region", { name: "Approved local appeal draft" })).toHaveCount(0);
  page.once("dialog", async dialog => { expect(dialog.message()).toContain(draft.description); await dialog.accept(); });
  expect(await call("draftCommunityAppeal", draft)).toMatchObject({ ok: true });
  await expect(page.getByRole("region", { name: "Approved local appeal draft" })).toContainText(draft.description);
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});

test("llms discovery is served and manual navigation works without a compatible runtime", async ({ page, request }) => {
  const discovery = await request.get("/llms.txt");
  expect(discovery.ok()).toBe(true);
  expect(await discovery.text()).toContain("draftCommunityAppeal");
  await page.goto("/missing");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
});
