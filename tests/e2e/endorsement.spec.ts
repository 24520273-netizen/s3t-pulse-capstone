import { test, expect } from "@playwright/test";
import { demoReels } from "../../apps/api/src/data/reels";

test("authenticated endorsement updates count once (mocked HTTP)", async ({ page }) => {
  const reel = demoReels[0];
  let requests = 0;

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
      reels: [reel]
    }
  }));

  await page.route(
    `**/api/v2/reels/${reel._id}/endorse`,
    async route => {
      requests += 1;

      expect(route.request().method()).toBe("PATCH");

      expect(route.request().headers().authorization)
        .toBe("Bearer mock-token");

      expect(route.request().postDataJSON()).toEqual({});

      await route.fulfill({
        json: {
          reel: {
            ...reel,
            endorsements: 1
          }
        }
      });
    }
  );

  await page.goto("/reels");

  const button = page.getByRole("button", {
    name: `Endorse reel: ${reel.title}`,
    exact: true
  });

  await expect(button).toBeEnabled();
  await button.click();

  await expect(page.getByText("Endorsements: 1", {
    exact: true
  })).toBeVisible();

  await expect(button).toBeDisabled();

  expect(requests).toBe(1);
});
