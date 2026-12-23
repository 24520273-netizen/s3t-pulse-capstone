import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import type { UploadTicket } from "../src/media.js";
import type { CloudinaryPort } from "../src/cloudinary.js";

function setup() {
  const tickets = new Map<string, UploadTicket>();

  const cloudinary = {
    sign: vi.fn<CloudinaryPort["sign"]>()
      .mockReturnValue({
        uploadMethod: "POST",
        uploadUrl: "https://api.cloudinary.com/v1_1/test/image/upload",
        fields: {
          signature: "test-signature"
        }
      }),

    verify: vi.fn<CloudinaryPort["verify"]>()
      .mockResolvedValue({
        mediaUrl: "https://res.cloudinary.com/test/image.png",
        prefix: Uint8Array.from([
          137, 80, 78, 71, 13, 10, 26, 10
        ])
      })
  };

  const app = createApp({
    cloudinary,

    verifyToken: async token => {
      if (token === "invalid-token") {
        throw new Error("Invalid token");
      }
      return token;
    },


    tickets: {
      async create(ticket) {
        tickets.set(ticket.uploadId, ticket);
      },

      async claim(id, uid) {
        const ticket = tickets.get(id);

        if (
          !ticket ||
          ticket.authorUid !== uid ||
          ticket.expiresAt <= Date.now()
        ) {
          return null;
        }

        tickets.delete(id);
        return ticket;
      }
    },

    posts: {
      async create(input) {
        return {
          _id: "post-1",
          ...input
        };
      },

      async list() {
        return [];
      }
    }
  });

  async function sign() {
    return request(app)
      .post("/api/v2/media/sign")
      .set("Authorization", "Bearer user-1")
      .send({
        contentType: "image/png",
        size: 1024
      })
      .expect(200);
  }

  return { app, cloudinary, sign };
}

describe("Cloudinary Media API", () => {
  it("returns signed POST parameters", async () => {
    const { sign } = setup();
    const response = await sign();

    expect(response.body.uploadMethod).toBe("POST");
    expect(response.body.signatureExpiresIn).toBe(3600);
    expect(response.body.ticketExpiresIn).toBe(300);
    expect(response.body.fields.signature).toBeTruthy();
    expect(response.body.uploadId).toBeTruthy();
    expect(response.body.mediaUrl).toBeUndefined();
  });

  it("rejects unauthenticated signing", async () => {
    const { app, cloudinary } = setup();

    await request(app)
      .post("/api/v2/media/sign")
      .send({
        contentType: "image/png",
        size: 1024
      })
      .expect(401);

    expect(cloudinary.sign).not.toHaveBeenCalled();
  });

  it("saves the server-verified CDN URL", async () => {
    const { app, sign, cloudinary } = setup();
    const signed = await sign();

    const response = await request(app)
      .post("/api/v2/posts")
      .set("Authorization", "Bearer user-1")
      .send({
        uploadId: signed.body.uploadId,
        caption: "Cloudinary upload"
      })
      .expect(201);

    expect(response.body.mediaUrl).toBe(
      "https://res.cloudinary.com/test/image.png"
    );

    expect(cloudinary.verify).toHaveBeenCalledTimes(1);
  });

  it("rejects uploads owned by another user", async () => {
    const { app, sign, cloudinary } = setup();
    const signed = await sign();

    await request(app)
      .post("/api/v2/posts")
      .set("Authorization", "Bearer user-2")
      .send({
        uploadId: signed.body.uploadId,
        caption: "Unauthorized"
      })
      .expect(403);

    expect(cloudinary.verify).not.toHaveBeenCalled();
  });

  it("rejects invalid image signatures", async () => {
    const { app, sign, cloudinary } = setup();
    const signed = await sign();

    cloudinary.verify.mockResolvedValueOnce({
      mediaUrl: "https://res.cloudinary.com/test/fake.png",
      prefix: Uint8Array.from([1, 2, 3, 4])
    });

    await request(app)
      .post("/api/v2/posts")
      .set("Authorization", "Bearer user-1")
      .send({
        uploadId: signed.body.uploadId,
        caption: "Invalid image"
      })
      .expect(422);
  });
});

describe("Homework 1 - API v2 contracts", () => {
  it("returns the feed from the versioned endpoint", async () => {
    const { app } = setup();

    const response = await request(app)
      .get("/api/v2/posts")
      .expect(200);

    expect(response.body).toEqual([]);
  });

  it("rejects unauthenticated post creation", async () => {
    const { app, cloudinary } = setup();

    await request(app)
      .post("/api/v2/posts")
      .send({
        caption: "Unauthorized post"
      })
      .expect(401);

    expect(cloudinary.verify).not.toHaveBeenCalled();
  });
});

describe("Homework 1 - Cloudinary Security", () => {
  it("rejects invalid tokens when signing", async () => {
    const { app, cloudinary } = setup();

    await request(app)
      .post("/api/v2/media/sign")
      .set("Authorization", "Bearer invalid-token")
      .send({
        contentType: "image/png",
        size: 1024
      })
      .expect(401);

    expect(cloudinary.sign).not.toHaveBeenCalled();
  });

  it("rejects invalid tokens when creating posts", async () => {
    const { app, cloudinary } = setup();

    await request(app)
      .post("/api/v2/posts")
      .set("Authorization", "Bearer invalid-token")
      .send({})
      .expect(401);

    expect(cloudinary.verify).not.toHaveBeenCalled();
  });

  it("rejects expired upload tickets", async () => {
    const { app, sign, cloudinary } = setup();
    const signed = await sign();

    const future = Date.now() + 301000;
    const clock = vi.spyOn(Date, "now")
      .mockReturnValue(future);

    try {
      await request(app)
        .post("/api/v2/posts")
        .set("Authorization", "Bearer user-1")
        .send({
          uploadId: signed.body.uploadId,
          caption: "Expired ticket"
        })
        .expect(403);

      expect(cloudinary.verify).not.toHaveBeenCalled();
    } finally {
      clock.mockRestore();
    }
  });

  it("rejects arbitrary client media URLs", async () => {
    const { app, sign, cloudinary } = setup();
    const signed = await sign();

    await request(app)
      .post("/api/v2/posts")
      .set("Authorization", "Bearer user-1")
      .send({
        uploadId: signed.body.uploadId,
        caption: "Untrusted URL",
        mediaUrl: "https://untrusted.example.test/fake.png"
      })
      .expect(400);

    expect(cloudinary.verify).not.toHaveBeenCalled();
  });

  it("rejects reuse of a consumed Cloudinary ticket", async () => {
    const { app, sign, cloudinary } = setup();
    const signed = await sign();

    const body = {
      uploadId: signed.body.uploadId,
      caption: "Single use ticket"
    };

    await request(app)
      .post("/api/v2/posts")
      .set("Authorization", "Bearer user-1")
      .send(body)
      .expect(201);

    await request(app)
      .post("/api/v2/posts")
      .set("Authorization", "Bearer user-1")
      .send(body)
      .expect(403);

    expect(cloudinary.verify).toHaveBeenCalledTimes(1);
  });
});

describe("Homework 1 - Additional API Security", () => {
  it.each([
    { contentType: "image/gif", size: 1024 },
    { contentType: "application/pdf", size: 1024 },
    { contentType: "image/png", size: 0 },
    { contentType: "image/png", size: -1 },
    { contentType: "image/png", size: 1.5 },
    { contentType: "image/png", size: 5242881 },
    { contentType: "image/png" },
    { contentType: "image/png", size: 1024, extra: true }
  ])("rejects invalid signing metadata: %j", async input => {
    const { app, cloudinary } = setup();

    await request(app)
      .post("/api/v2/media/sign")
      .set("Authorization", "Bearer user-1")
      .send(input)
      .expect(400);

    expect(cloudinary.sign).not.toHaveBeenCalled();
  });

  it("handles signing failures without exposing internal details", async () => {
    const { app, cloudinary } = setup();

    cloudinary.sign.mockImplementationOnce(() => {
      throw new Error("Internal storage failure");
    });

    const response = await request(app)
      .post("/api/v2/media/sign")
      .set("Authorization", "Bearer user-1")
      .send({ contentType: "image/png", size: 1024 })
      .expect(500);

    expect(response.text)
      .not.toContain("Internal storage failure");
  });

  it("rejects missing or invalid uploaded assets", async () => {
    const { app, sign, cloudinary } = setup();
    const signed = await sign();

    cloudinary.verify.mockResolvedValueOnce(null);

    await request(app)
      .post("/api/v2/posts")
      .set("Authorization", "Bearer user-1")
      .send({
        uploadId: signed.body.uploadId,
        caption: "Invalid asset"
      })
      .expect(422);
  });

  it.each([
    { caption: 123 },
    { caption: "Missing upload ID" },
    { uploadId: "invalid", caption: "Test" }
  ])("rejects invalid post metadata: %j", async input => {
    const { app, cloudinary } = setup();

    await request(app)
      .post("/api/v2/posts")
      .set("Authorization", "Bearer user-1")
      .send(input)
      .expect(400);

    expect(cloudinary.verify).not.toHaveBeenCalled();
  });
});

describe("Homework 1 - Upload Ticket Contract", () => {
  it.each([
    "image/jpeg",
    "image/png",
    "image/webp"
  ])("accepts supported format: %s", async contentType => {
    const { app, cloudinary } = setup();

    await request(app)
      .post("/api/v2/media/sign")
      .set("Authorization", "Bearer user-1")
      .send({
        contentType,
        size: 1024
      })
      .expect(200);

    expect(cloudinary.sign).toHaveBeenCalledWith(
      expect.stringMatching(/^lab6-exercise1\//),
      contentType
    );
  });

  it("binds the ticket to its owner and limits its lifetime", async () => {
    const { app, sign, cloudinary } = setup();

    const before = Date.now();
    const signed = await sign();
    const after = Date.now();

    await request(app)
      .post("/api/v2/posts")
      .set("Authorization", "Bearer user-1")
      .send({
        uploadId: signed.body.uploadId,
        caption: "Verified ticket"
      })
      .expect(201);

    const ticket = cloudinary.verify.mock.calls[0][0];

    expect(ticket.authorUid).toBe("user-1");
    expect(ticket.uploadId).toBe(signed.body.uploadId);
    expect(ticket.expiresAt).toBeGreaterThanOrEqual(
      before + 300000
    );
    expect(ticket.expiresAt).toBeLessThanOrEqual(
      after + 300000
    );
  });
});
