import { describe, it, expect, vi } from "vitest";
import { publishPost } from "../src/upload";

const signed = {
  uploadId: "upload-1",
  uploadMethod: "POST",
  uploadUrl: "https://api.cloudinary.com/v1_1/test/image/upload",
  fields: {
    api_key: "test-key",
    timestamp: "1234567890",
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
  caption: "Cloudinary test"
};

function setup() {
  const file = new File(["image"], "test.png", {
    type: "image/png"
  });

  return {
    input: {
      file,
      caption: "Cloudinary test",
      token: "firebase-token"
    },
    fetcher: vi.fn<typeof fetch>()
  };
}

describe("Cloudinary Direct Upload Client", () => {
  it("uploads native FormData directly to Cloudinary", async () => {
    const { input, fetcher } = setup();

    fetcher
      .mockResolvedValueOnce(Response.json(signed))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(Response.json(post, { status: 201 }));

    await expect(publishPost(input, fetcher))
      .resolves.toEqual(post);

    expect(fetcher).toHaveBeenCalledTimes(3);

    const [url, options] = fetcher.mock.calls[1];

    expect(url).toBe(signed.uploadUrl);
    expect(options?.method).toBe("POST");
    expect(options?.body).toBeInstanceOf(FormData);

    const form = options?.body as FormData;

    expect(form.get("signature")).toBe("test-signature");
    expect((form.get("file") as File).name).toBe("test.png");

    const headers = new Headers(options?.headers);

    expect(headers.has("Authorization")).toBe(false);
    expect(headers.has("Content-Type")).toBe(false);

    expect(JSON.parse(
      String(fetcher.mock.calls[2][1]?.body)
    )).toEqual({
      uploadId: "upload-1",
      caption: "Cloudinary test"
    });
  });

  it("does not create posts after failed uploads", async () => {
    const { input, fetcher } = setup();

    fetcher
      .mockResolvedValueOnce(Response.json(signed))
      .mockResolvedValueOnce(new Response(null, { status: 400 }));

    await expect(publishPost(input, fetcher))
      .rejects.toThrow();

    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("rejects untrusted storage URLs", async () => {
    const { input, fetcher } = setup();

    fetcher.mockResolvedValueOnce(Response.json({
      ...signed,
      uploadUrl: "https://untrusted.example.test/upload"
    }));

    await expect(publishPost(input, fetcher))
      .rejects.toThrow();

    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

describe("Cloudinary TTL Contract", () => {
  it.each([
    { signatureExpiresIn: 300 },
    { signatureExpiresIn: 7200 },
    { ticketExpiresIn: 3600 },
    { ticketExpiresIn: 0 }
  ])("rejects invalid TTL: %j", async invalidTTL => {
    const { input, fetcher } = setup();

    fetcher.mockResolvedValueOnce(Response.json({
      ...signed,
      ...invalidTTL
    }));

    await expect(publishPost(input, fetcher))
      .rejects.toThrow();

    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

describe("Homework 1 - Post Response Contract", () => {
  it("preserves server-generated post timestamps", async () => {
    const { input, fetcher } = setup();

    const createdPost = {
      ...post,
      createdAt: "2026-12-16T04:00:00.000Z",
      updatedAt: "2026-12-16T04:00:00.000Z"
    };

    fetcher
      .mockResolvedValueOnce(Response.json(signed))
      .mockResolvedValueOnce(
        new Response(null, { status: 200 })
      )
      .mockResolvedValueOnce(
        Response.json(createdPost, { status: 201 })
      );

    await expect(publishPost(input, fetcher))
      .resolves.toEqual(createdPost);
  });
});

function mockXHR() {
  const xhr = {
    status: 200,
    timeout: 0,
    withCredentials: false,

    upload: {
      onprogress: null as ((event: {
        loaded: number;
        total: number;
        lengthComputable: boolean;
      }) => void) | null
    },

    onload: null as (() => void) | null,
    onerror: null as (() => void) | null,
    onabort: null as (() => void) | null,
    ontimeout: null as (() => void) | null,

    open: vi.fn(),
    send: vi.fn<(body: FormData) => void>(),
    setRequestHeader: vi.fn()
  };

  vi.stubGlobal("XMLHttpRequest", function () {
    return xhr;
  });

  return xhr;
}

describe("Homework 1 - Real Upload Progress", () => {
  it("reports progress using actual uploaded bytes", async () => {
    const { input, fetcher } = setup();
    const onProgress = vi.fn();
    const xhr = mockXHR();

    xhr.send.mockImplementation(() => {
      xhr.upload.onprogress?.({
        loaded: 25,
        total: 100,
        lengthComputable: true
      });

      xhr.upload.onprogress?.({
        loaded: 75,
        total: 100,
        lengthComputable: true
      });

      xhr.upload.onprogress?.({
        loaded: 100,
        total: 100,
        lengthComputable: true
      });

      xhr.onload?.();
    });

    fetcher
      .mockResolvedValueOnce(Response.json(signed))
      .mockResolvedValueOnce(
        Response.json(post, { status: 201 })
      );

    try {
      await expect(publishPost({
        ...input,
        onProgress
      }, fetcher)).resolves.toEqual(post);

      expect(onProgress).toHaveBeenCalledWith(25);
      expect(onProgress).toHaveBeenCalledWith(75);
      expect(onProgress).toHaveBeenCalledWith(100);

      expect(xhr.open).toHaveBeenCalledWith(
        "POST",
        signed.uploadUrl
      );

      expect(xhr.send).toHaveBeenCalledWith(
        expect.any(FormData)
      );

      expect(fetcher).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("reports indeterminate progress when total is unknown", async () => {
    const { input, fetcher } = setup();
    const onProgress = vi.fn();
    const xhr = mockXHR();

    xhr.send.mockImplementation(() => {
      xhr.upload.onprogress?.({
        loaded: 25,
        total: 0,
        lengthComputable: false
      });

      xhr.onload?.();
    });

    fetcher
      .mockResolvedValueOnce(Response.json(signed))
      .mockResolvedValueOnce(
        Response.json(post, { status: 201 })
      );

    try {
      await publishPost({
        ...input,
        onProgress
      }, fetcher);

      expect(onProgress).toHaveBeenCalledWith(null);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("does not create a post after an upload network error", async () => {
    const { input, fetcher } = setup();
    const xhr = mockXHR();

    xhr.send.mockImplementation(() => {
      xhr.onerror?.();
    });

    fetcher.mockResolvedValueOnce(
      Response.json(signed)
    );

    try {
      await expect(publishPost({
        ...input,
        onProgress: vi.fn()
      }, fetcher)).rejects.toThrow();

      expect(xhr.send).toHaveBeenCalledTimes(1);
      expect(fetcher).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
