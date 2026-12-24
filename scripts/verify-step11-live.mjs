/* global process, console, fetch, AbortSignal, performance, File, atob */
import { chromium, expect } from "@playwright/test";
import { parse } from "dotenv";
import {
  mkdirSync,
  readFileSync,
  writeFileSync
} from "node:fs";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { ReelModel } from "../apps/api/dist/reels.js";
import { SignatureModel } from "../apps/api/dist/endorsements.js";
import { demoReels } from "../apps/api/dist/data/reels.js";

const web = parse(readFileSync("apps/web/.env"));
const api = parse(readFileSync("apps/api/.env"));

const base = "http://127.0.0.1:5173";
const evidence = "evidence/step11";
const run = randomUUID();

let browser;
let ownedReelId;
let stage = "preflight";

const sessions = [];
const checks = {};

async function apiRequest(path, options = {}) {
  return fetch(`http://127.0.0.1:3101${path}`, {
    ...options,
    signal: AbortSignal.timeout(20000)
  });
}

async function waitSubscribed(session, channel) {
  await expect.poll(
    () => session.subscriptions.has(channel),
    { timeout: 20000 }
  ).toBe(true);
}

async function postEvent(token, event, expectedStatus) {
  const response = await apiRequest("/api/v2/football/events", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(event)
  });

  expect(response.status).toBe(expectedStatus);
  return response.json();
}

try {
  mkdirSync(evidence, { recursive: true });

  const email = process.env.S3T_LIVE_EMAIL;
  const password = process.env.S3T_LIVE_PASSWORD;

  if (!email || !password) {
    throw new Error("Firebase test account required");
  }

  const health = await apiRequest("/api/live");
  expect(health.status).toBe(200);

  stage = "Firebase sign-in";

  const login = await fetch(
    "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword" +
      `?key=${encodeURIComponent(web.VITE_FIREBASE_API_KEY)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password,
        returnSecureToken: true
      }),
      signal: AbortSignal.timeout(20000)
    }
  );

  if (!login.ok) {
    throw new Error(`Firebase sign-in returned HTTP ${login.status}`);
  }

  const identity = await login.json();

  if (typeof identity.idToken !== "string") {
    throw new Error("Firebase did not return an ID token");
  }

  const token = identity.idToken;

  stage = "authentication boundaries";

  const anonymous = await apiRequest("/api/v2/football/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}"
  });

  expect(anonymous.status).toBe(401);

  const invalid = await apiRequest("/api/v2/football/events", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer invalid-step11-token"
    },
    body: "{}"
  });

  expect(invalid.status).toBe(401);

  checks.authentication = {
    anonymousHttp: anonymous.status,
    invalidTokenHttp: invalid.status
  };

  stage = "browser sessions";

  stage = "browser launch";
  browser = await chromium.launch({ headless: true });

  for (const name of ["A", "B"]) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 }
    });

    const page = await context.newPage();

    const session = {
      name,
      page,
      subscriptions: new Set(),
      messages: [],
      consoleIssues: 0
    };

    sessions.push(session);

    page.on("pageerror", () => session.consoleIssues++);

    page.on("console", message => {
      if (["error", "warning"].includes(message.type())) {
        session.consoleIssues++;
      }
    });

    page.on("websocket", socket => {
      socket.on("framereceived", ({ payload }) => {
        try {
          const message = JSON.parse(payload.toString());

          if (
            message.event === "pusher_internal:subscription_succeeded"
          ) {
            session.subscriptions.add(message.channel);
          }

          if (
            message.event === "post-created" ||
            message.event === "changed"
          ) {
            session.messages.push({
              channel: message.channel,
              event: message.event
            });
          }
        } catch {
          // Ignore non-JSON frames.
        }
      });
    });

    stage = `browser ${name}: navigation`;
    await page.goto(`${base}/evidence`);

    stage = `browser ${name}: Firebase client sign-in`;
    await page.evaluate(async credentials => {
      const module = await import("/src/auth.ts");
      const auth = module.createFirebaseAuth();

      if (!auth) throw new Error("Firebase client not configured");

      await auth.login(credentials.email, credentials.password);
    }, { email, password });

    stage = `browser ${name}: Pusher subscription`;
    await waitSubscribed(session, "s3t-pulse-evidence");
  }

  stage = "Cloudinary signed upload";

  const caption = `Step 11 live evidence ${run}`;

  const post = await sessions[0].page.evaluate(
    async input => {
      const module = await import("/src/upload.ts");

      const bytes = Uint8Array.from(
        atob(input.png),
        character => character.charCodeAt(0)
      );

      const file = new File(
        [bytes],
        "step11-live.png",
        { type: "image/png" }
      );

      const created = await module.publishPost({
        file,
        caption: input.caption,
        token: input.token
      });

      return { id: created._id };
    },
    {
      caption,
      token,
      png:
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
    }
  );

  for (const session of sessions) {
    await expect(
      session.page.getByText(caption, { exact: true })
    ).toBeVisible({ timeout: 20000 });

    await expect.poll(
      () => session.messages.some(
        message =>
          message.channel === "s3t-pulse-evidence" &&
          message.event === "post-created"
      ),
      { timeout: 10000 }
    ).toBe(true);

    await session.page.getByText(caption, { exact: true })
      .screenshot({
        path: `${evidence}/live-post-${session.name}.png`
      });
  }

  await sessions[1].page.reload();

  await expect(
    sessions[1].page.getByText(caption, { exact: true })
  ).toBeVisible({ timeout: 20000 });

  checks.media = {
    signedUploadAndPostCreated: true,
    twoSessionsReceivedPost: true,
    postVisibleAfterReload: true,
    postIdRecorded: Boolean(post.id)
  };

  stage = "owned reel fixture";

  await mongoose.connect(api.MONGODB_URI, {
    dbName: "s3t_pulse_capstone",
    serverSelectionTimeoutMS: 5000
  });

  const fixture = {
    ...demoReels[0],
    _id: new mongoose.Types.ObjectId(),
    title: `Step 11 live reel ${run}`,
    endorsements: 0
  };

  const reel = await ReelModel.create(fixture);
  ownedReelId = reel._id;

  for (const session of sessions) {
    session.subscriptions.delete("s3t-pulse-live");
    await session.page.goto(`${base}/reels`);
    await waitSubscribed(session, "s3t-pulse-live");

    await expect(session.page.getByRole("button", {
      name: `Endorse reel: ${fixture.title}`,
      exact: true
    })).toBeEnabled({ timeout: 20000 });
  }

  stage = "live endorsement";

  await sessions[0].page.getByRole("button", {
    name: `Endorse reel: ${fixture.title}`,
    exact: true
  }).click();

  for (const session of sessions) {
    const button = session.page.getByRole("button", {
      name: `Endorse reel: ${fixture.title}`,
      exact: true
    });

    const container = button.locator("..");

    await expect(container)
      .toContainText("Endorsements: 1", { timeout: 20000 });

    await container.screenshot({
      path: `${evidence}/live-endorsement-${session.name}.png`
    });
  }

  const duplicate = await apiRequest(
    `/api/v2/reels/${reel._id.toString()}/endorse`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: "{}"
    }
  );

  expect(duplicate.status).toBe(409);

  const storedReel = await ReelModel.findById(reel._id).lean();
  expect(storedReel.endorsements).toBe(1);

  checks.endorsement = {
    twoSessionsShowCount: 1,
    duplicateHttp: duplicate.status,
    storedCount: storedReel.endorsements
  };

  stage = "football subscriptions";

  for (const session of sessions) {
    session.subscriptions.delete("s3t-pulse-live");
    await session.page.goto(`${base}/football`);
    await waitSubscribed(session, "s3t-pulse-live");

    await expect(session.page.getByRole("region", {
      name: "Losing streak",
      exact: true
    })).toBeVisible({ timeout: 20000 });
  }

  const region = sessions[0].page.getByRole("region", {
    name: "Losing streak",
    exact: true
  });

  const beforeText = await region.innerText();
  const before = Number(beforeText.match(/\b\d+\b/)?.[0]);

  expect(Number.isFinite(before)).toBe(true);

  const snapshotResponse = await apiRequest("/api/v2/football");
  expect(snapshotResponse.status).toBe(200);

  const snapshot = await snapshotResponse.json();

  const latest = Math.max(
    Date.now(),
    ...snapshot.dashboard.matches.map(
      match => Date.parse(match.playedAt)
    )
  );

  const matchId = `live-${run}`;

  const match = {
    eventId: `match-${run}`,
    type: "match.updated",
    payload: {
      id: matchId,
      playedAt: new Date(latest + 1000).toISOString(),
      status: "completed",
      result: "loss"
    }
  };

  stage = "live football mutation";

  const started = performance.now();
  await postEvent(token, match, 201);

  const elapsed = [];

  for (const session of sessions) {
    await expect(session.page.getByRole("region", {
      name: "Losing streak",
      exact: true
    }).getByText(String(before + 1), {
      exact: true
    })).toBeVisible({ timeout: 20000 });

    elapsed.push(Math.round(performance.now() - started));
  }

  const currentPosition = snapshot.dashboard.standings.currentPosition;
  const nextPosition = currentPosition === 1
    ? 2
    : currentPosition - 1;

  await postEvent(token, {
    eventId: `standings-${run}`,
    type: "standings.updated",
    payload: {
      currentPosition: nextPosition,
      previousPosition: currentPosition,
      totalTeams: snapshot.dashboard.standings.totalTeams
    }
  }, 201);

  const reactionMessage = `Live football reaction ${run}`;

  const reaction = {
    eventId: `reaction-${run}`,
    type: "reaction.created",
    payload: {
      id: `reaction-${run}`,
      matchId,
      author: "Demo Supporter",
      message: reactionMessage,
      createdAt: new Date().toISOString()
    }
  };

  await postEvent(token, reaction, 201);

  const replay = await postEvent(token, reaction, 200);
  expect(replay.duplicate).toBe(true);

  for (const session of sessions) {
    await expect(
      session.page.getByText(reactionMessage, { exact: true })
    ).toHaveCount(1, { timeout: 20000 });

    await expect(
      session.page.getByRole("region", {
        name: "Standings",
        exact: true
      })
    ).toContainText(
      `${nextPosition} / ${snapshot.dashboard.standings.totalTeams}`,
      { timeout: 20000 }
    );

    await session.page.getByRole("region", {
      name: "Losing streak",
      exact: true
    }).screenshot({
      path: `${evidence}/live-football-${session.name}.png`
    });
  }

  await sessions[1].page.reload();

  await expect(sessions[1].page.getByRole("region", {
    name: "Losing streak",
    exact: true
  }).getByText(String(before + 1), {
    exact: true
  })).toBeVisible({ timeout: 20000 });

  await expect(
    sessions[1].page.getByText(reactionMessage, { exact: true })
  ).toHaveCount(1);

  checks.football = {
    before,
    after: before + 1,
    sessionObservationMs: elapsed,
    duplicateHttp: 200,
    reactionCountPerSession: 1,
    visibleAfterReload: true
  };

  stage = "final verification";

  const liveResponse = await apiRequest("/api/live");
  expect(liveResponse.status).toBe(200);

  const live = await liveResponse.json();
  expect(live.delivered).toBeGreaterThan(0);
  expect(live.failed).toBe(0);

  for (const session of sessions) {
    expect(session.consoleIssues).toBe(0);
  }

  const report = {
    success: true,
    measuredAt: new Date().toISOString(),
    url: base,
    checks,
    changeStreamWorker: live,
    sessions: sessions.map(session => ({
      session: session.name,
      consoleIssues: session.consoleIssues,
      observedPostEvent: session.messages.some(
        message => message.event === "post-created"
      ),
      observedChangeNotification: session.messages.some(
        message => message.event === "changed"
      )
    }))
  };

  writeFileSync(
    `${evidence}/live-results.json`,
    JSON.stringify(report, null, 2) + "\n"
  );

  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  let detail = error instanceof Error
    ? error.message
    : "Unknown error";

  const secrets = [
    process.env.S3T_LIVE_EMAIL,
    process.env.S3T_LIVE_PASSWORD,
    ...Object.values(api),
    ...Object.values(web)
  ].filter(value =>
    typeof value === "string" && value.length > 0
  ).sort((a, b) => b.length - a.length);

  for (const value of secrets) {
    detail = detail.split(value).join("[REDACTED]");
  }

  detail = detail
    .replace(/https?:\/\/[^\s"'<>]+/g, "[URL]")
    .replace(/Bearer\s+[^\s"'<>]+/gi, "Bearer [REDACTED]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[TOKEN]")
    .slice(0, 3000);

  const report = {
    success: false,
    measuredAt: new Date().toISOString(),
    failedStage: stage,
    detail,
    sessions: sessions.map(session => ({
      session: session.name,
      subscriptions: [...session.subscriptions],
      consoleIssues: session.consoleIssues
    }))
  };

  mkdirSync(evidence, { recursive: true });

  writeFileSync(
    `${evidence}/live-results.json`,
    JSON.stringify(report, null, 2) + "\n"
  );

  console.error(`Step 11 live verification failed at: ${stage}`);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();

  if (
    ownedReelId &&
    mongoose.connection.readyState === 1
  ) {
    await SignatureModel.deleteMany({ reelId: ownedReelId });
    await ReelModel.deleteOne({ _id: ownedReelId });
  }

  await mongoose.disconnect();
}
