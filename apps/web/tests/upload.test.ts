import { describe, it, expect, vi } from "vitest";
import { publishPost } from "../src/upload";

const signed = {
  uploadId: "upload-1",
  uploadMethod: "POST",
  uploadUrl: "https://api.cloudinary.com/v1_1/test/image/upload",
  fields: {
    signature: "test-signature"
  },
  signatureExpiresIn: 3600,
  ticketExpiresIn: 300
};

const post = {
  createdAt: "2026-12-16T04:00:00.000Z",
  updatedAt: "2026-12-16T04:00:00.000Z",
  _id: "post-1",
  authorUid: "user-1",
  mediaUrl: "https://res.cloudinary.com/test/image.png",
  caption: "Hello Lab 6"
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json"
    }
  });
}

function setup() {
  const file = new File(["test-image"], "image.png", {
    type: "image/png"
  });

  const input = {
    file,
    caption: "Hello Lab 6",
    token: "valid-token"
  };

  const fetcher = vi.fn<typeof fetch>();

  return { file, input, fetcher };
}

describe("Homework 1 - Direct Upload Client", () => {
  it("requests signing, uploads directly and saves metadata", async () => {
    const { file, input, fetcher } = setup();

    fetcher
      .mockResolvedValueOnce(jsonResponse(signed))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(jsonResponse(post, 201));

    await expect(publishPost(input, fetcher))
      .resolves.toEqual(post);

    expect(fetcher).toHaveBeenCalledTimes(3);

    const [signUrl, signOptions] = fetcher.mock.calls[0];

    expect(signUrl).toBe("/api/v2/media/sign");
    expect(signOptions?.method).toBe("POST");

    expect(new Headers(signOptions?.headers).get("Authorization"))
      .toBe("Bearer valid-token");

    expect(JSON.parse(String(signOptions?.body))).toEqual({
      contentType: "image/png",
      size: file.size
    });

    const [storageUrl, storageOptions] = fetcher.mock.calls[1];

    expect(storageUrl).toBe(signed.uploadUrl);
    expect(storageOptions?.method).toBe("POST");
    expect(storageOptions?.body).toBeInstanceOf(FormData);

    expect(new Headers(storageOptions?.headers).has("Content-Type")).toBe(false);

    expect(new Headers(storageOptions?.headers).has("Authorization"))
      .toBe(false);

    const [postUrl, postOptions] = fetcher.mock.calls[2];

    expect(postUrl).toBe("/api/v2/posts");
    expect(postOptions?.method).toBe("POST");

    expect(new Headers(postOptions?.headers).get("Authorization"))
      .toBe("Bearer valid-token");

    expect(JSON.parse(String(postOptions?.body))).toEqual({
      uploadId: signed.uploadId,
      caption: input.caption
    });
  });

  it("stops when signing fails", async () => {
    const { input, fetcher } = setup();

    fetcher.mockResolvedValueOnce(
      jsonResponse({ error: "Unauthorized" }, 401)
    );

    await expect(publishPost(input, fetcher))
      .rejects.toThrow();

    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("does not save metadata when storage upload fails", async () => {
    const { input, fetcher } = setup();

    fetcher
      .mockResolvedValueOnce(jsonResponse(signed))
      .mockResolvedValueOnce(new Response(null, { status: 403 }));

    await expect(publishPost(input, fetcher))
      .rejects.toThrow();

    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("rejects failed post creation", async () => {
    const { input, fetcher } = setup();

    fetcher
      .mockResolvedValueOnce(jsonResponse(signed))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(
        jsonResponse({ error: "Invalid media" }, 422)
      );

    await expect(publishPost(input, fetcher))
      .rejects.toThrow();

    expect(fetcher).toHaveBeenCalledTimes(3);
  });
});

it("rejects legacy S3 signing responses", async () => {
  const { input, fetcher } = setup();

  fetcher.mockResolvedValueOnce(jsonResponse({
    uploadId: "legacy-upload",
    uploadUrl: "https://storage.example.test/upload",
    mediaUrl: "https://cdn.example.test/image.png",
    requiredHeaders: {
      "Content-Type": "image/png"
    },
    expiresIn: 300
  }));

  await expect(publishPost(input, fetcher))
    .rejects.toThrow();

  expect(fetcher).toHaveBeenCalledTimes(1);
});
