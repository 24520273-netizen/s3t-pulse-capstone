import { mkdirSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { demoReels } from "../../apps/api/src/data/reels";

for (const width of [320, 1440]) {
  test(`reels filters and playback work at ${width}px (mocked)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });

    await page.addInitScript(() => {
      HTMLMediaElement.prototype.play = function () {
        return Promise.resolve();
      };

      HTMLMediaElement.prototype.pause = function () {
        return undefined;
      };
    });

    await page.route("**/api/v2/reels", route => route.fulfill({
      json: {
        simulated: true,
        reels: demoReels
      }
    }));

    await page.goto("/reels");

    await expect(page.getByRole("heading", {
      name: "Video Reels",
      exact: true
    })).toBeVisible();

    await expect(page.getByRole("article")).toHaveCount(4);

    await page.getByLabel("Player", { exact: true })
      .selectOption("Himass");

    await page.getByLabel("Stage", { exact: true })
      .selectOption("Final");

    await expect(page.getByRole("article")).toHaveCount(1);

    const title = demoReels[0].title;

    await page.getByRole("button", {
      name: `Play video: ${title}`,
      exact: true
    }).click();

    await expect(page.getByRole("button", {
      name: `Pause video: ${title}`,
      exact: true
    })).toBeVisible();

    await page.getByRole("button", {
      name: `Pause video: ${title}`,
      exact: true
    }).click();

    await expect(page.getByRole("button", {
      name: `Play video: ${title}`,
      exact: true
    })).toBeVisible();

    expect(await page.evaluate(() =>
      document.documentElement.scrollWidth <= window.innerWidth
    )).toBe(true);

    mkdirSync("evidence/step8", { recursive: true });

    await page.screenshot({
      path: `evidence/step8/reels-${width}-mocked.png`,
      fullPage: true
    });

    await page.getByRole("button", {
      name: "Reset filters",
      exact: true
    }).click();

    await expect(page.getByRole("article")).toHaveCount(4);
  });
}
