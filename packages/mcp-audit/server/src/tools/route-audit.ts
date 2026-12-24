import { chromium } from "playwright";

export type RouteViolation = {
  rule:
    | "button-name"
    | "input-label"
    | "heading-order"
    | "image-alt";
  message: string;
};

export type RouteAuditResult = {
  url: string;
  violationCount: number;
  violations: RouteViolation[];
};

function validateTarget(
  url: string,
  allowedOrigin: string
): URL {
  const target = new URL(url);
  const allowed = new URL(allowedOrigin);

  if (
    allowed.protocol !== "http:" ||
    allowed.hostname !== "127.0.0.1" ||
    !allowed.port ||
    target.protocol !== "http:" ||
    target.origin !== allowed.origin ||
    target.username ||
    target.password
  ) {
    throw new Error("Audit target not allowed");
  }

  return target;
}

export async function auditRoute(
  url: string,
  allowedOrigin: string
): Promise<RouteAuditResult> {
  const target = validateTarget(url, allowedOrigin);

  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    timeout: 15000
  });

  try {
    const context = await browser.newContext({
      serviceWorkers: "block",
      acceptDownloads: false
    });

    context.setDefaultTimeout(10000);

    let blockedRequest = false;

    await context.routeWebSocket("**/*", async socket => {
      blockedRequest = true;
      await socket.close();
    });

    await context.route("**/*", async route => {
      try {
        const request = route.request();
        const requestUrl = new URL(request.url());

        if (
          requestUrl.origin !== target.origin ||
          requestUrl.username ||
          requestUrl.password ||
          !["GET", "HEAD"].includes(request.method())
        ) {
          blockedRequest = true;
          await route.abort();
          return;
        }

        const response = await route.fetch({
          maxRedirects: 0,
          timeout: 10000
        });

        try {
          if (
            response.status() >= 300 &&
            response.status() < 400
          ) {
            blockedRequest = true;
            await route.abort();
            return;
          }

          await route.fulfill({ response });
        } finally {
          await response.dispose();
        }
      } catch {
        blockedRequest = true;
        await route.abort().catch(() => {});
      }
    });

    const page = await context.newPage();

    const response = await page.goto(target.href, {
      waitUntil: "load",
      timeout: 15000
    });

    if (
      !response?.ok() ||
      blockedRequest ||
      new URL(page.url()).origin !== target.origin
    ) {
      throw new Error("Audit navigation rejected");
    }

    const snapshot = await page.locator("body")
      .ariaSnapshot({ timeout: 10000 });

    const violations: RouteViolation[] = [];

    function report(
      rule: RouteViolation["rule"],
      message: string,
      count = 1
    ) {
      for (let index = 0; index < count; index++) {
        violations.push({ rule, message });
      }
    }

    const unnamedButtons = await page.getByRole(
      "button",
      { name: "", exact: true }
    ).count();

    report(
      "button-name",
      "Button has no accessible name.",
      unnamedButtons
    );

    const inputRoles = [
      "textbox",
      "searchbox",
      "combobox",
      "spinbutton",
      "checkbox",
      "radio",
      "slider",
      "listbox",
      "switch"
    ] as const;

    for (const role of inputRoles) {
      const count = await page.getByRole(
        role,
        { name: "", exact: true }
      ).count();

      report(
        "input-label",
        "Input has no accessible label.",
        count
      );
    }

    const unnamedImages = page.getByRole(
      "img",
      { name: "", exact: true }
    );

    const missingAlt = page.locator(
      'img:not([alt]):not([aria-label]):not([aria-labelledby]):not([role="presentation"]):not([role="none"]):not([aria-hidden="true"]):visible'
    );

    const imageCount = await unnamedImages
      .or(missingAlt)
      .count();

    report(
      "image-alt",
      "Image has no accessible alternative.",
      imageCount
    );

    const headings = Array.from(
      snapshot.matchAll(
        /^\s*-\s+heading\b.*\[level=(\d+)\]/gm
      ),
      match => Number(match[1])
    );

    let previousLevel = 0;

    for (const level of headings) {
      if (level > previousLevel + 1) {
        report(
          "heading-order",
          "Heading skips a semantic level."
        );
      }

      previousLevel = level;
    }

    if (
      blockedRequest ||
      new URL(page.url()).origin !== target.origin
    ) {
      throw new Error("Audit request rejected");
    }

    return {
      url,
      violationCount: violations.length,
      violations
    };
  } finally {
    await browser.close();
  }
}
