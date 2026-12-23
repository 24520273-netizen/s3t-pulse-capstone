import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import type {
  PostRecord,
  UploadTicket
} from "../src/media.js";
import type { CloudinaryPort } from "../src/cloudinary.js";

function setup() {
  const tickets = new Map<string, UploadTicket>();

  const post: PostRecord = {
    _id: "realtime-post",
    authorUid: "user-1",
    mediaUrl: "https://res.cloudinary.com/test/image.png",
    caption: "Realtime evidence",
    createdAt: new Date("2026-12-16T04:00:00.000Z"),
    updatedAt: new Date("2026-12-16T04:00:00.000Z")
  };

  const createPost = vi.fn()
    .mockResolvedValue(post);

  const publishPostCreated = vi.fn<
    (post: PostRecord) => Promise<void>
  >().mockResolvedValue(undefined);

  const cloudinary: CloudinaryPort = {
    sign: () => ({
      uploadMethod: "POST",
      uploadUrl: "https://api.cloudinary.com/v1_1/test/image/upload",
      fields: {
        signature: "test-signature"
      }
    }),

    verify: async () => ({
      mediaUrl: post.mediaUrl,
      prefix: Uint8Array.from([
        137, 80, 78, 71, 13, 10, 26, 10
      ])
    })
  };

  const app = createApp({
    cloudinary,
    publishPostCreated,

    verifyToken: async () => "user-1",


    tickets: {
      async create(ticket) {
        tickets.set(ticket.uploadId, ticket);
      },

      async claim(id, uid) {
        const ticket = tickets.get(id);

        if (!ticket ||
            ticket.authorUid !== uid ||
            ticket.expiresAt <= Date.now()) {
          return null;
        }

        tickets.delete(id);
        return ticket;
      }
    },

    posts: {
      create: createPost,
      list: async () => []
    }
  });

  async function publish(expectedStatus: number) {
    const signed = await request(app)
      .post("/api/v2/media/sign")
      .set("Authorization", "Bearer valid-token")
      .send({
        contentType: "image/png",
        size: 1024
      })
      .expect(200);

    return request(app)
      .post("/api/v2/posts")
      .set("Authorization", "Bearer valid-token")
      .send({
        uploadId: signed.body.uploadId,
        caption: post.caption
      }).expect(expectedStatus);
  }

  return {
    post,
    createPost,
    publishPostCreated,
    publish
  };
}

describe("Homework 1 - Backend Realtime", () => {
  it("publishes a delta after successful persistence", async () => {
    const result = setup();

    await result.publish(201);

    expect(result.createPost)
      .toHaveBeenCalledTimes(1);

    expect(result.publishPostCreated)
      .toHaveBeenCalledExactlyOnceWith(result.post);

    expect(
      result.createPost.mock.invocationCallOrder[0]
    ).toBeLessThan(
      result.publishPostCreated.mock.invocationCallOrder[0]
    );
  });

  it("does not broadcast when database persistence fails", async () => {
    const result = setup();

    result.createPost.mockRejectedValueOnce(
      new Error("Database unavailable")
    );

    await result.publish(500);

    expect(result.publishPostCreated)
      .not.toHaveBeenCalled();
  });

  it("preserves successful publication if realtime delivery fails", async () => {
    const result = setup();

    result.publishPostCreated.mockRejectedValueOnce(
      new Error("Pusher unavailable")
    );

    const response = await result.publish(201);

    expect(response.body._id).toBe(result.post._id);

    expect(result.createPost)
      .toHaveBeenCalledTimes(1);

    expect(result.publishPostCreated)
      .toHaveBeenCalledTimes(1);
  });
});
