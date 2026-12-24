/* global process, console */
import { parse } from "dotenv";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  copyFileSync
} from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";

function readEnv(file) {
  return existsSync(file)
    ? parse(readFileSync(file))
    : {};
}

function saveEnv(file, values) {
  mkdirSync(dirname(file), { recursive: true });

  const text = Object.entries(values)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) =>
      `${key}=${JSON.stringify(String(value))}`
    )
    .join("\n");

  writeFileSync(file, text + "\n");
}

try {
  const oldApiFile = resolve(
    "../Lab6_HW/Homework1/server/.env"
  );

  const oldWebFile = resolve(
    "../Lab6_HW/Homework1/client/.env"
  );

  const apiFile = resolve("apps/api/.env");
  const webFile = resolve("apps/web/.env");

  const oldApi = readEnv(oldApiFile);
  const currentApi = readEnv(apiFile);
  const oldWeb = readEnv(oldWebFile);
  const currentWeb = readEnv(webFile);

  const apiSource = { ...oldApi, ...currentApi };
  const webSource = { ...oldWeb, ...currentWeb };

  const apiKeys = [
    "FIREBASE_PROJECT_ID",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
    "PUSHER_APP_ID",
    "PUSHER_KEY",
    "PUSHER_SECRET",
    "PUSHER_CLUSTER"
  ];

  const api = Object.fromEntries(
    apiKeys.map(key => [key, apiSource[key]])
  );

  const webKeys = [
    "VITE_FIREBASE_API_KEY",
    "VITE_FIREBASE_AUTH_DOMAIN",
    "VITE_FIREBASE_PROJECT_ID",
    "VITE_FIREBASE_APP_ID"
  ];

  const web = Object.fromEntries(
    webKeys.map(key => [key, webSource[key]])
  );

  const missing = [
    ...apiKeys.filter(key => !api[key]?.trim()),
    ...webKeys.filter(key => !web[key]?.trim())
  ];

  if (missing.length) {
    throw new Error(
      `Missing environment fields: ${missing.join(", ")}`
    );
  }

  if (
    api.FIREBASE_PROJECT_ID !==
    web.VITE_FIREBASE_PROJECT_ID
  ) {
    throw new Error(
      "Frontend and backend Firebase projects do not match."
    );
  }

  api.PORT = "3101";
  api.STORAGE_MODE = "cloudinary";
  api.MONGODB_URI =
    "mongodb://127.0.0.1:27018/s3t_pulse_capstone" +
    "?replicaSet=s3t-rs&directConnection=true";

  web.VITE_AUTH_MODE = "firebase";
  web.VITE_PUSHER_KEY = api.PUSHER_KEY;
  web.VITE_PUSHER_CLUSTER = api.PUSHER_CLUSTER;

  const supplied = process.argv.slice(2)
    .find(argument => argument.startsWith("--credential="))
    ?.slice("--credential=".length);

  let credential;

  if (supplied) {
    const source = resolve(supplied);
    const parsed = JSON.parse(readFileSync(source, "utf8"));

    if (
      parsed.type !== "service_account" ||
      !parsed.private_key ||
      parsed.project_id !== api.FIREBASE_PROJECT_ID
    ) {
      throw new Error(
        "Expected a service account JSON for the configured Firebase project."
      );
    }

    const folder = join(
      process.env.LOCALAPPDATA,
      "S3TPulse",
      "credentials"
    );

    mkdirSync(folder, { recursive: true });
    credential = join(folder, "firebase-admin.json");

    if (resolve(source) !== resolve(credential)) {
      copyFileSync(source, credential);
    }
  }

  if (!credential && currentApi.GOOGLE_APPLICATION_CREDENTIALS) {
    credential = resolve(
      dirname(apiFile),
      currentApi.GOOGLE_APPLICATION_CREDENTIALS
    );
  }

  if (!credential && process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    credential = resolve(
      process.env.GOOGLE_APPLICATION_CREDENTIALS
    );
  }

  if (!credential && oldApi.GOOGLE_APPLICATION_CREDENTIALS) {
    const value = oldApi.GOOGLE_APPLICATION_CREDENTIALS;

    credential = isAbsolute(value)
      ? value
      : resolve(dirname(oldApiFile), value);
  }

  if (!credential && process.env.APPDATA) {
    const candidate = join(
      process.env.APPDATA,
      "gcloud",
      "application_default_credentials.json"
    );

    if (existsSync(candidate)) credential = candidate;
  }

  if (credential && existsSync(credential)) {
    api.GOOGLE_APPLICATION_CREDENTIALS =
      credential.replaceAll("\\", "/");
  }

  saveEnv(apiFile, api);
  saveEnv(webFile, web);

  console.log("Private capstone environment files prepared.");
  console.log("Firebase projects match: true");
  console.log("Pusher key and cluster aligned: true");

  if (!api.GOOGLE_APPLICATION_CREDENTIALS) {
    console.log("Firebase Admin credential file required.");
    process.exitCode = 2;
  } else {
    console.log("Firebase Admin credential file found.");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
