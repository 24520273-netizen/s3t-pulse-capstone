import { expect, test } from "@playwright/test";
test("dossier route submits an authenticated demonstration appeal (mocked HTTP)", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/api/v2/dossiers/himass", route => route.fulfill({ json: {
    simulated: true, serverTimeMs: Date.now(), dossier: {
      id: "himass", playerName: "Himass", caseId: "DEMO-001", category: "Sample review A",
      reviewStage: "Initial assessment", status: "Under review", summary: "Fictional demonstration dossier.",
      evidence: ["Sample review document A"]
    }
  }}));
  await page.route("**/api/v2/dossiers/himass/appeals", async route => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().headers().authorization).toBe("Bearer mock-token");
    const body = route.request().postDataJSON();
    expect(body.dossierId).toBe("himass");
    expect(body.clientRequestId).toMatch(/^[a-f0-9-]{36}$/);
    await route.fulfill({ status: 201, json: { appeal: { id: "33c4c612-f29b-41ab-9d83-137eaefcf341", status: "submitted" } } });
  });
  await page.goto("/dossier/himass");
  await expect(page.getByRole("heading", { name: "Himass", exact: true })).toBeVisible();
  await page.getByLabel("Appeal reason", { exact: true }).selectOption("procedural");
  await page.getByLabel("Description", { exact: true }).fill("Academic demonstration request for a fictional case review.");
  await page.getByRole("checkbox", { name: /academic demonstration/ }).check();
  await page.getByRole("button", { name: "Submit appeal", exact: true }).click();
  await expect(page.getByText("Appeal submitted. Reference:", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Submit appeal", exact: true })).toBeDisabled();
  expect(errors).toEqual([]);
});
