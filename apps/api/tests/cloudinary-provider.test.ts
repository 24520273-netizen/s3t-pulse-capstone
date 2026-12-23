import { describe, it, expect, vi, afterEach } from "vitest";
import { createCloudinaryProvider } from "../src/cloudinary.js";
import type { UploadTicket } from "../src/media.js";

const mocks = vi.hoisted(() => ({
  config: vi.fn(),
  resource: vi.fn(),
  url: vi.fn()
}));

vi.mock("cloudinary", () => ({
  v2: {
    config: mocks.config,
    api: {
      resource: mocks.resource
    },
    url: mocks.url
  }
}));

const publicId = "lab6-exercise1/user-1/upload-1";
const mediaUrl = "https://res.cloudinary.com/test/image/authenticated/image.png";

const ticket: UploadTicket = {
  uploadId: "upload-1",
  authorUid: "user-1",
  stagingKey: publicId,
  deliveryKey: publicId,
  mediaUrl: `urn:cloudinary:${publicId}`,
  contentType: "image/png",
  size: 1024,
  expiresAt: Date.now() + 300000
};

const asset = {
  public_id: publicId,
  resource_type: "image",
  type: "authenticated",
  bytes: 1024,
  format: "png",
  version: 123456
};

const prefix = [
  137, 80, 78, 71, 13, 10, 26, 10
];

function setup() {
  mocks.resource.mockResolvedValue(asset);
  mocks.url.mockReturnValue(mediaUrl);

  const fetcher = vi.fn().mockImplementation(async () =>
    new Response(Uint8Array.from(prefix), {
      status: 206
    })
  );

  vi.stubGlobal("fetch", fetcher);

  const provider = createCloudinaryProvider({
    cloudName: "test",
    apiKey: "test-key",
    apiSecret: "test-secret"
  });

  return { provider, fetcher };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Homework 1 - Cloudinary Asset Security", () => {
  it("verifies authenticated asset and reads image prefix", async () => {
    const { provider, fetcher } = setup();

    expect(await provider.verify(ticket)).toEqual({
      mediaUrl,
      prefix: Uint8Array.from(prefix)
    });

    expect(mocks.resource).toHaveBeenCalledWith(
      publicId,
      {
        resource_type: "image",
        type: "authenticated"
      }
    );

    expect(mocks.url).toHaveBeenCalledWith(
      publicId,
      expect.objectContaining({
        sign_url: true,
        version: asset.version,
        type: "authenticated"
      })
    );

    expect(fetcher).toHaveBeenCalledWith(
      mediaUrl,
      expect.objectContaining({
        headers: { Range: "bytes=0-15" },
        redirect: "error"
      })
    );
  });

  it.each([
    ["wrong public ID", { public_id: "another-image" }],
    ["wrong resource type", { resource_type: "video" }],
    ["unauthenticated asset", { type: "upload" }],
    ["size mismatch", { bytes: 2048 }],
    ["wrong format", { format: "gif" }],
    ["missing version", { version: undefined }]
  ])("rejects %s", async (_name, patch) => {
    const { provider, fetcher } = setup();

    mocks.resource.mockResolvedValueOnce({
      ...asset,
      ...patch
    });

    expect(await provider.verify(ticket)).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects assets larger than 5 MiB", async () => {
    const { provider, fetcher } = setup();
    const size = 5 * 1024 * 1024 + 1;

    mocks.resource.mockResolvedValueOnce({
      ...asset,
      bytes: size
    });

    expect(await provider.verify({
      ...ticket,
      size
    })).toBeNull();

    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects missing Cloudinary assets", async () => {
    const { provider, fetcher } = setup();

    mocks.resource.mockRejectedValueOnce({
      http_code: 404
    });

    expect(await provider.verify(ticket)).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects failed image downloads", async () => {
    const { provider, fetcher } = setup();

    fetcher.mockResolvedValueOnce(
      new Response(null, { status: 403 })
    );

    await expect(provider.verify(ticket))
      .rejects.toThrow("Cloudinary media verification failed");
  });
});
