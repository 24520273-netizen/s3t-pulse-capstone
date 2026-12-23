import { test, expect } from "@playwright/test";

test("Cloudinary signed direct upload and post creation", async ({ page }) => {
  const calls: string[] = [];
  const errors: string[] = [];

  const image = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRuoAAAAASUVORK5CYII=",
    "base64"
  );

  const uploadUrl =
    "https://api.cloudinary.com/v1_1/test/image/upload";

  const mediaUrl =
    "https://cdn.example.test/image.png";

  page.on("pageerror", error => {
    errors.push(error.message);
  });

  page.on("console", message => {
    if (["error", "warning"].includes(message.type())) {
      errors.push(message.text());
    }
  });

  await page.route("**/api/v2/media/sign", async route => {
    calls.push("sign");

    expect(route.request().method()).toBe("POST");
    expect(route.request().headers()["authorization"])
      .toMatch(/^Bearer /);

    expect(route.request().postDataJSON()).toEqual({
      contentType: "image/png",
      size: image.length
    });

    await route.fulfill({
      json: {
        uploadId: "upload-1",
        uploadMethod: "POST",
        uploadUrl,
        fields: {
          api_key: "mock-key",
          timestamp: "1800000000",
          signature: "mock-signature",
          public_id: "test/image",
          overwrite: "false",
          allowed_formats: "png",
          type: "authenticated"
        },
        signatureExpiresIn: 3600,
        ticketExpiresIn: 300
      }
    });
  });

  await page.route(uploadUrl, async route => {
    const request = route.request();

    const corsHeaders = {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "content-type"
    };

    if (request.method() === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: corsHeaders
      });
      return;
    }

    calls.push("upload");

    expect(request.method()).toBe("POST");

    expect(request.headers()["content-type"])
      .toMatch(/^multipart\/form-data;.*boundary=/);

    expect(request.headers()["authorization"])
      .toBeUndefined();

    const body = request.postDataBuffer();

    expect(body).not.toBeNull();
    expect(body?.includes(image)).toBe(true);
    expect(body?.toString()).toContain('name="signature"');
    expect(body?.toString()).toContain("mock-signature");
    expect(body?.toString()).toContain('name="file"');

    await route.fulfill({
      status: 200,
      headers: corsHeaders,
      json: {
        public_id: "test/image",
        secure_url: mediaUrl
      }
    });
  });

  await page.route("**/api/v2/posts", async route => {
    if (route.request().method() === "GET") {
      await route.fulfill({ json: [] });
      return;
    }

    calls.push("create-post");

    expect(route.request().method()).toBe("POST");
    expect(route.request().headers()["authorization"])
      .toMatch(/^Bearer /);

    expect(route.request().postDataJSON()).toEqual({
      uploadId: "upload-1",
      caption: "Homework 1 E2E"
    });

    await route.fulfill({
      status: 201,
      json: {
        _id: "post-1",
        authorUid: "mock-user",
        createdAt: "2026-12-16T04:00:00.000Z",
        updatedAt: "2026-12-16T04:00:00.000Z",
        mediaUrl,
        caption: "Homework 1 E2E"
      }
    });
  });

  await page.route(mediaUrl, route =>
    route.fulfill({
      status: 200,
      contentType: "image/png",
      body: image
    })
  );

  await page.goto("/");

  await expect(page.getByText("Mock authentication mode"))
    .toBeVisible({ timeout: 5000 });

  await page.getByLabel("Image", { exact: true }).setInputFiles({
    name: "image.png",
    mimeType: "image/png",
    buffer: image
  });

  await page.getByLabel("Caption").fill("Homework 1 E2E");

  await page.getByRole("button", { name: "Publish" }).click();

  await expect(
    page.getByText("Post published successfully.", { exact: true })
  ).toBeVisible();

  const feed = page.getByRole("region", {
    name: "Social Evidence Feed"
  });

  await expect(
    feed.getByRole("article")
      .getByText("Homework 1 E2E", { exact: true })
  ).toBeVisible();

  await expect(feed.getByRole("article")).toHaveCount(1);

  expect(calls).toEqual([
    "sign",
    "upload",
    "create-post"
  ]);

  expect(errors).toEqual([]);
});
