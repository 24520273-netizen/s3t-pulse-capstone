import { describe, it, expect } from "vitest";
import { v2 as cloudinary } from "cloudinary";
import { signCloudinaryUpload } from "../src/cloudinary.js";

const config = {
  cloudName: "test-cloud",
  apiKey: "test-key",
  apiSecret: "test-secret"
};

describe("Cloudinary Signed Upload", () => {
  it("generates signed direct upload parameters", () => {
    const result = signCloudinaryUpload(
      config,
      "lab6-exercise1/test-image",
      "image/png"
    );

    expect(result.uploadMethod).toBe("POST");

    expect(result.uploadUrl).toBe(
      "https://api.cloudinary.com/v1_1/test-cloud/image/upload"
    );

    expect(result.fields.public_id)
      .toBe("lab6-exercise1/test-image");

    expect(result.fields.api_key).toBe("test-key");
    expect(result.fields.signature).toBeTruthy();
    expect(result.fields.overwrite).toBe("false");
    expect(result.fields.allowed_formats).toBe("png");
    expect(result.fields.type).toBe("authenticated");

    expect(JSON.stringify(result))
      .not.toContain("test-secret");
  });

  it("signs all server-controlled upload parameters", () => {
    const result = signCloudinaryUpload(
      config,
      "lab6-exercise1/test-image",
      "image/png"
    );

    const {
      signature,
      api_key,
      ...params
    } = result.fields;

    expect(api_key).toBe(config.apiKey);

    expect(signature).toBe(
      cloudinary.utils.api_sign_request(
        params,
        config.apiSecret
      )
    );
  });
});
