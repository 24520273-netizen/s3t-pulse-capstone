import { describe, it, expect, vi } from "vitest";
import { signCloudinaryUpload } from "../src/cloudinary.js";

const config = {
  cloudName: "test",
  apiKey: "test-key",
  apiSecret: "test-secret"
};

describe("Homework 1 - Signed Media Security", () => {
  it("signs authenticated uploads without exposing the secret", () => {
    const result = signCloudinaryUpload(
      config,
      "lab6-exercise1/user-1/image-1",
      "image/png"
    );

    expect(result.uploadMethod).toBe("POST");
    expect(result.fields.signature).toBeTruthy();
    expect(result.fields.overwrite).toBe("false");
    expect(result.fields.type).toBe("authenticated");
    expect(result.fields.allowed_formats).toBe("png");
    expect(JSON.stringify(result)).not.toContain(config.apiSecret);
  });

  it("binds the signature to public ID and image format", () => {
    const clock = vi.spyOn(Date, "now")
      .mockReturnValue(1800000000000);

    try {
      const sign = (
        id: string,
        type: "image/png" | "image/jpeg"
      ) => signCloudinaryUpload(config, id, type);

      const original = sign(
        "lab6-exercise1/user-1/image-1",
        "image/png"
      );

      const changedId = sign(
        "lab6-exercise1/user-1/image-2",
        "image/png"
      );

      const changedType = sign(
        "lab6-exercise1/user-1/image-1",
        "image/jpeg"
      );

      expect(original.fields.signature)
        .not.toBe(changedId.fields.signature);

      expect(original.fields.signature)
        .not.toBe(changedType.fields.signature);
    } finally {
      clock.mockRestore();
    }
  });
});
