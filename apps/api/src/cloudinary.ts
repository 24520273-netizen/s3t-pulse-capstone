import { v2 as cloudinary } from "cloudinary";
import type { ImageType } from "./media.js";

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export interface CloudinaryUpload {
  uploadMethod: "POST";
  uploadUrl: string;
  fields: Record<string, string>;
}

const formats: Record<ImageType, string> = {
  "image/jpeg": "jpg,jpeg",
  "image/png": "png",
  "image/webp": "webp"
};

export function signCloudinaryUpload(
  config: CloudinaryConfig,
  publicId: string,
  contentType: ImageType
): CloudinaryUpload {
  if (!/^lab6-exercise1\/[a-zA-Z0-9/_-]+$/.test(publicId)) {
    throw new Error("Invalid public ID");
  }

  if (!formats[contentType]) {
    throw new Error("Unsupported image format");
  }

  const params = {
    timestamp: String(Math.floor(Date.now() / 1000)),
    public_id: publicId,
    overwrite: "false",
    allowed_formats: formats[contentType],
    type: "authenticated"
  };

  const signature = cloudinary.utils.api_sign_request(
    params,
    config.apiSecret
  );

  return {
    uploadMethod: "POST",
    uploadUrl:
      `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,

    fields: {
      ...params,
      api_key: config.apiKey,
      signature
    }
  };
}

export interface VerifiedCloudinaryImage {
  mediaUrl: string;
  prefix: Uint8Array;
}

export interface CloudinaryPort {
  sign(
    publicId: string,
    contentType: ImageType
  ): CloudinaryUpload;

  verify(
    ticket: import("./media.js").UploadTicket
  ): Promise<VerifiedCloudinaryImage | null>;
}

export function createCloudinaryProvider(
  config: CloudinaryConfig
): CloudinaryPort {
  cloudinary.config({
    cloud_name: config.cloudName,
    api_key: config.apiKey,
    api_secret: config.apiSecret,
    secure: true
  });

  return {
    sign(publicId, contentType) {
      return signCloudinaryUpload(
        config,
        publicId,
        contentType
      );
    },

    async verify(ticket) {
      let result: unknown;

      try {
        result = await cloudinary.api.resource(
          ticket.stagingKey,
          {
            resource_type: "image",
            type: "authenticated"
          }
        );
      } catch (error) {
        const details = error as {
          http_code?: number;
          error?: { http_code?: number };
        };

        if (
          details.http_code === 404 ||
          details.error?.http_code === 404
        ) {
          return null;
        }

        throw error;
      }

      const asset = result as {
        public_id?: string;
        resource_type?: string;
        type?: string;
        bytes?: number;
        format?: string;
        version?: number;
      };

      if (
        asset.public_id !== ticket.stagingKey ||
        asset.resource_type !== "image" ||
        asset.type !== "authenticated" ||
        asset.bytes !== ticket.size ||
        !asset.bytes ||
        asset.bytes > 5 * 1024 * 1024 ||
        !asset.format ||
        !formats[ticket.contentType].split(",").includes(asset.format) ||
        !Number.isSafeInteger(asset.version) ||
        !asset.version ||
        asset.version <= 0
      ) {
        return null;
      }

      const mediaUrl = cloudinary.url(asset.public_id, {
        secure: true,
        resource_type: "image",
        type: "authenticated",
        sign_url: true,
        version: asset.version,
        format: asset.format
      });

      const response = await fetch(mediaUrl, {
        headers: {
          Range: "bytes=0-15"
        },
        redirect: "error",
        signal: AbortSignal.timeout(10000)
      });

      if (!response.ok || !response.body) {
        throw new Error("Cloudinary media verification failed");
      }

      const reader = response.body.getReader();
      const prefix = new Uint8Array(16);
      let length = 0;

      try {
        while (length < prefix.length) {
          const chunk = await reader.read();

          if (chunk.done) break;

          const part = chunk.value.subarray(
            0,
            prefix.length - length
          );

          prefix.set(part, length);
          length += part.length;
        }
      } finally {
        await reader.cancel().catch(() => undefined);
      }

      return {
        mediaUrl,
        prefix: prefix.slice(0, length)
      };
    }
  };
}
