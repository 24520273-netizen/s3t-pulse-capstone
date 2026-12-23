import { describe, it, expect } from "vitest";
import { PostModel } from "../src/post.js";

describe("Exercise 1 - Post Schema", () => {
  it("stores post metadata without media binary", () => {
    const paths = Object.keys(PostModel.schema.paths);

    expect(paths).toEqual(expect.arrayContaining([
      "authorUid",
      "mediaUrl",
      "caption",
      "createdAt",
      "updatedAt"
    ]));

    const allowed = [
      "_id",
      "__v",
      "authorUid",
      "mediaUrl",
      "caption",
      "createdAt",
      "updatedAt"
    ];

    expect(paths.every(path => allowed.includes(path)))
      .toBe(true);

    expect(PostModel.schema.options.timestamps).toBe(true);
  });

  it("requires authorUid and mediaUrl", () => {
    const error = new PostModel().validateSync();

    expect(error).toBeDefined();

    expect(Object.keys(error?.errors ?? {}))
      .toEqual(expect.arrayContaining([
        "authorUid",
        "mediaUrl"
      ]));
  });

  it("provides compound indexes for feed queries", () => {
    const indexes = PostModel.schema.indexes();

    expect(indexes.some(([fields]) =>
      fields.createdAt === -1 &&
      fields._id === -1
    )).toBe(true);

    expect(indexes.some(([fields]) =>
      fields.authorUid === 1 &&
      fields.createdAt === -1
    )).toBe(true);
  });
});
