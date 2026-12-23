import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

function read(path: string): string {
  const fullPath = resolve(process.cwd(), path);

  expect(
    existsSync(fullPath),
    `Missing file: ${path}`
  ).toBe(true);

  return readFileSync(fullPath, "utf8").replace(/^\uFEFF/, "");
}

describe("Capstone - Architecture Contracts", () => {
  it("uses Express 5 and Mongoose 8", () => {
    const pkg = JSON.parse(read("apps/api/package.json"));

    expect(pkg.dependencies.express).toMatch(/^5\./);
    expect(pkg.dependencies.mongoose).toMatch(/^8\./);
  });

  it("enables TypeScript strict mode", () => {
    const config = JSON.parse(read("tsconfig.json"));

    expect(config.compilerOptions.strict).toBe(true);
  });

  it("does not depend on legacy GridFS packages", () => {
    const pkg = JSON.parse(read("apps/api/package.json"));

    const dependencies = {
      ...pkg.dependencies,
      ...pkg.devDependencies
    };

    expect(dependencies).not.toHaveProperty("gridfs-stream");
    expect(dependencies).not.toHaveProperty("multer-gridfs-storage");
  });

  it("uses Cloudinary-only signed direct upload", () => {
    const pkg = JSON.parse(read("apps/api/package.json"));

    expect(pkg.dependencies).toHaveProperty("cloudinary");
    expect(pkg.dependencies)
      .not.toHaveProperty("@aws-sdk/client-s3");
    expect(pkg.dependencies)
      .not.toHaveProperty("@aws-sdk/s3-request-presigner");

    const provider = read("apps/api/src/cloudinary.ts");
    const client = read("apps/web/src/upload.ts");
    const entry = read("apps/api/src/index.ts");

    expect(provider).toContain("api_sign_request");
    expect(provider).toContain('overwrite: "false"');
    expect(client).toContain("new FormData()");
    expect(client).toContain("XMLHttpRequest");
    expect(entry).toContain("createCloudinaryProvider");
    expect(entry).not.toContain("S3Client");
    expect(client).not.toContain('method: "PUT"');
  });

  it("does not use deprecated Mongoose connection options", () => {
    const source = read("apps/api/src/db.ts");

    expect(source).toContain("mongoose.connect");
    expect(source).not.toContain("useNewUrlParser");
    expect(source).not.toContain("useUnifiedTopology");
  });

  it("keeps Cloudinary and Pusher secrets on the backend", () => {
    const backend = read("apps/api/.env.example");
    const frontend = read("apps/web/.env.example");

    expect(backend).toContain("CLOUDINARY_CLOUD_NAME=");
    expect(backend).toContain("CLOUDINARY_API_KEY=");
    expect(backend).toContain("CLOUDINARY_API_SECRET=");
    expect(backend).toContain("PUSHER_SECRET=");

    expect(backend).not.toMatch(
      /AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY|S3_BUCKET/
    );

    expect(frontend).not.toMatch(
      /CLOUDINARY_API_SECRET|PUSHER_SECRET|PRIVATE_KEY|AWS_SECRET_ACCESS_KEY/
    );
  });
});

