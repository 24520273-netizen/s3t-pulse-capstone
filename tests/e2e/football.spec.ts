import { mkdirSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { initialDashboard } from "@s3t-pulse/football";

for (const width of [320, 390, 768, 1440]) {
  test(`football dashboard is responsive at ${width}px (mocked HTTP)`, async ({ page }) => {
    const errors: string[] = [];

    page.on("pageerror", error => {
      errors.push(error.message);
    });

    await page.setViewportSize({
      width,
      height: 1000
    });

    await page.route("**/api/v2/football", route => route.fulfill({
      json: {
        simulated: true,
        dashboard: initialDashboard
      }
    }));

    await page.goto("/football");

    await expect(page.getByRole("heading", {
      name: "Man Dan FC",
      exact: true
    })).toBeVisible();

    await expect(page.getByText(
      "Demo data - simulated football results",
      { exact: true }
    )).toBeVisible();

    const streak = page.getByRole("region", {
      name: "Losing streak"
    });

    await expect(streak.getByText("3", {
      exact: true
    })).toBeVisible();

    const standings = page.getByRole("region", {
      name: "Standings"
    });

    await expect(standings.getByText("19 / 20"))
      .toBeVisible();

    await expect(standings.getByText("Second from bottom", {
      exact: true
    })).toBeVisible();

    await expect(page.getByRole("table", {
      name: "Match history"
    })).toBeVisible();

    await expect(page.getByText("Demo Fan", {
      exact: true
    })).toBeVisible();

    expect(await page.evaluate(() =>
      document.documentElement.scrollWidth <= window.innerWidth
    )).toBe(true);

    mkdirSync("evidence/step10", {
      recursive: true
    });

    await page.screenshot({
      path: `evidence/step10/football-${width}-mocked.png`,
      fullPage: true
    });

    expect(errors).toEqual([]);
  });
}
