import { z } from "zod";

export interface UploadInput {
  onProgress?: (percent: number | null) => void;
  file: File;
  caption: string;
  token: string;
}

export interface PostRecord {
  createdAt: string;
  updatedAt: string;
  _id: string;
  authorUid: string;
  mediaUrl: string;
  caption: string;
}

const cloudinaryUploadSchema = z.object({
  uploadId: z.string().min(1),
  uploadMethod: z.literal("POST"),
  uploadUrl: z.string().url(),
  fields: z.record(z.string(), z.string()),
  signatureExpiresIn: z.literal(3600),
  ticketExpiresIn: z.literal(300)
});

export const postSchema: z.ZodType<PostRecord> = z.object({
  _id: z.string().min(1),
  authorUid: z.string().min(1),
  mediaUrl: z.string().url(),
  caption: z.string(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true })
});

export const feedSchema = z.array(postSchema);

function uploadCloudinaryWithProgress(
  url: string,
  formData: FormData,
  onProgress: (percent: number | null) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.upload.onprogress = event => {
      if (!event.lengthComputable || event.total <= 0) {
        onProgress(null);
        return;
      }

      const percent = Math.floor(
        (event.loaded / event.total) * 100
      );

      onProgress(Math.max(0, Math.min(100, percent)));
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error("Cloudinary upload failed"));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Upload network error"));
    };

    xhr.onabort = () => {
      reject(new Error("Upload cancelled"));
    };

    xhr.ontimeout = () => {
      reject(new Error("Upload timed out"));
    };

    xhr.open("POST", url);
    xhr.withCredentials = false;
    xhr.timeout = 120000;

    xhr.send(formData);
  });
}

export async function publishPost(
  input: UploadInput,
  fetcher: typeof fetch = fetch
): Promise<PostRecord> {
  const { file, caption, token } = input;

  if (!token.trim()) {
    throw new Error("Authentication required");
  }

  if (!["image/jpeg", "image/png", "image/webp"]
    .includes(file.type)) {
    throw new Error("Unsupported image format");
  }

  if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
    throw new Error("File must not exceed 5 MiB");
  }

  const apiHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`
  };

  // Step 1: Request signed upload URL.
  const signResponse = await fetcher("/api/v2/media/sign", {
    method: "POST",
    headers: apiHeaders,
    body: JSON.stringify({
      contentType: file.type,
      size: file.size
    })
  });

  if (!signResponse.ok) {
    throw new Error("Signing request failed");
  }

  const payload = await signResponse.json();


  const signed = cloudinaryUploadSchema.parse(payload);

  const target = new URL(signed.uploadUrl);

  if (
    target.origin !== "https://api.cloudinary.com" ||
    !/^\/v1_1\/[^/]+\/image\/upload$/.test(target.pathname)
  ) {
    throw new Error("Invalid Cloudinary upload URL");
  }

  const formData = new FormData();

  for (const [key, value] of Object.entries(signed.fields)) {
    formData.append(key, value);
  }

  formData.append("file", file);

  if (input.onProgress) {
    await uploadCloudinaryWithProgress(
      signed.uploadUrl,
      formData,
      input.onProgress
    );
  } else {
    const uploadResponse = await fetcher(signed.uploadUrl, {
      method: "POST",
      body: formData,
      credentials: "omit",
      redirect: "error"
    });

    if (!uploadResponse.ok) {
      throw new Error("Cloudinary upload failed");
    }
  }

  const postResponse = await fetcher("/api/v2/posts", {
    method: "POST",
    headers: apiHeaders,
    body: JSON.stringify({
      uploadId: signed.uploadId,
      caption
    })
  });

  if (!postResponse.ok) {
    throw new Error("Post creation failed");
  }

  return postSchema.parse(await postResponse.json());
}
