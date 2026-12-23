import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { AuthPort, ClientUser } from "./auth";
import { publishPost, feedSchema, postSchema } from "./upload";
import { EvidencePostCard } from "./components/EvidencePostCard";
import { IncidentStoriesCarousel } from "./components/IncidentStoriesCarousel";
import type { PostRecord } from "./upload";

function mergePosts(
  current: PostRecord[],
  incoming: PostRecord[]
): PostRecord[] {
  const merged = new Map<string, PostRecord>();

  for (const post of current) {
    merged.set(post._id, post);
  }

  for (const post of incoming) {
    merged.set(post._id, post);
  }

  return Array.from(merged.values()).sort((a, b) =>
    Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
    b._id.localeCompare(a._id)
  );
}

interface AppProps {
  auth: AuthPort | null;
  mockMode: boolean;
  subscribeToPosts?: (handler: (data: unknown) => void) => (() => void);
}

export function App({ auth, mockMode, subscribeToPosts }: AppProps) {
  const id = useId();

  const [user, setUser] = useState<ClientUser | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [file, setFile] = useState<File>();
  const [caption, setCaption] = useState("");
  const [posts, setPosts] = useState<PostRecord[]>([]);
  const [pendingPost, setPendingPost] = useState<PostRecord | null>(null);
  const pendingSequence = useRef(0);
  const pendingPreview = useRef<string | null>(null);
  const [feedLoading, setFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (auth) {
      return auth.subscribe(setUser);
    }
  }, [auth]);

  useEffect(() => {
    const controller = new AbortController();

    const unsubscribe = subscribeToPosts?.(data => {
      if (controller.signal.aborted) return;

      const result = postSchema.safeParse(data);

      if (result.success) {
        setPosts(previous =>
          mergePosts(previous, [result.data])
        );
      }
    });

    async function loadPosts() {
      try {
        const response = await fetch("/api/v2/posts", {
          signal: controller.signal
        });

        if (!response.ok) {
          throw new Error("Unable to load feed");
        }

        const data = feedSchema.parse(await response.json());

        if (!controller.signal.aborted) {
          setPosts(previous =>
            mergePosts(data, previous)
          );
        }
      } catch {
        if (!controller.signal.aborted) {
          setFeedError("Unable to load feed.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setFeedLoading(false);
        }
      }
    }

    void loadPosts();

    return () => {
      controller.abort();
      unsubscribe?.();
    };
  }, [subscribeToPosts]);

  useEffect(() => {
    return () => {
      if (pendingPreview.current) {
        URL.revokeObjectURL(pendingPreview.current);
        pendingPreview.current = null;
      }
    };
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!auth) return;

    setError("");
    setBusy(true);

    try {
      await auth.login(email, password);
      setPassword("");
    } catch {
      setError("Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    try {
      await auth?.logout();
    } catch {
      setError("Sign out failed.");
    }
  }

  async function handlePublish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!auth || !user || !file || busy || pendingPreview.current) {
      return;
    }

    const form = event.currentTarget;

    setError("");
    setUploadProgress(null);
    setStatus("Uploading media...");
    setBusy(true);

    let previewUrl: string | undefined;

    try {
      previewUrl = URL.createObjectURL(file);
      pendingPreview.current = previewUrl;

      const now = new Date().toISOString();

      setPendingPost({
        _id: `pending-${id}-${++pendingSequence.current}`,
        authorUid: user.uid,
        mediaUrl: previewUrl,
        caption: caption.trim(),
        createdAt: now,
        updatedAt: now
      });

      const token = await auth.getToken();

      const post = await publishPost({
        file,
        caption: caption.trim(),
        token,
        onProgress: setUploadProgress
      });

      setPosts(previous => mergePosts(previous, [post]));

      setCaption("");
      setFile(undefined);
      form.reset();
      setStatus("Post published successfully.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Upload failed."
      );

      setStatus("");
    } finally {
      setPendingPost(null);

      if (previewUrl && pendingPreview.current === previewUrl) {
        URL.revokeObjectURL(previewUrl);
        pendingPreview.current = null;
      }

      setBusy(false);
    }
  }

  return (
    <main className="container">
      <header>
        <h1>#JusticeForHimassTanVuu</h1>
        <p>Social Evidence Platform</p>
      </header>

      <section>
        <h2>Authentication</h2>

        {mockMode && (
          <p role="status">Mock authentication mode</p>
        )}

        {!auth ? (
          <p>Firebase configuration is missing.</p>
        ) : user ? (
          <>
            <p>Signed in as {user.email}</p>

            <button
              type="button"
              onClick={handleLogout}
              disabled={busy}
            >
              Sign out
            </button>
          </>
        ) : (
          <form onSubmit={handleLogin}>
            <label htmlFor={`${id}-email`}>Email</label>
            <input
              id={`${id}-email`}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={event => setEmail(event.target.value)}
            />

            <label htmlFor={`${id}-password`}>Password</label>
            <input
              id={`${id}-password`}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={event => setPassword(event.target.value)}
            />

            <button type="submit" disabled={busy}>
              Login
            </button>
          </form>
        )}
      </section>

      <section>
        <h2>Create a post</h2>

        {user ? (
          <form onSubmit={handlePublish}>
            <label htmlFor={`${id}-image`}>Image</label>
            <input
              id={`${id}-image`}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              required
              disabled={busy}
              onChange={event => {
                setFile(event.target.files?.[0]);
              }}
            />

            <small>JPEG, PNG or WebP. Maximum 5 MiB.</small>

            <label htmlFor={`${id}-caption`}>Caption</label>
            <textarea
              id={`${id}-caption`}
              value={caption}
              maxLength={500}
              disabled={busy}
              onChange={event => setCaption(event.target.value)}
            />

            <button
              type="submit"
              disabled={busy || !file}
            >
              Publish
            </button>
          </form>
        ) : (
          <p>Sign in to upload media.</p>
        )}

        {busy && status === "Uploading media..." && (
          <div className="upload-progress">
            <label htmlFor={`${id}-progress`}>
              Media upload progress
            </label>

            <progress
              id={`${id}-progress`}
              max={100}
              value={uploadProgress ?? undefined}
            />

            <span>
              {uploadProgress === null
                ? "Uploading..."
                : `${uploadProgress}%`}
            </span>
          </div>
        )}

        {status && <p role="status">{status}</p>}
        {error && <p role="alert">{error}</p>}
      </section>

      <IncidentStoriesCarousel
        posts={posts}
        loading={feedLoading}
        unavailable={Boolean(feedError)}
      />

      <section aria-label="Social Evidence Feed">
        <h2>Social Evidence Feed</h2>

        {feedLoading && (
          <p role="status">Loading evidence...</p>
        )}

        {feedError && (
          <p role="alert">{feedError}</p>
        )}

        {!feedLoading && !feedError &&
          posts.length === 0 && !pendingPost && (
            <p role="status">No posts yet.</p>
          )}

        <div className="evidence-feed">
          {pendingPost && (
            <EvidencePostCard
              key={pendingPost._id}
              post={pendingPost}
              pending
            />
          )}

          {posts.map(post => (
            <EvidencePostCard
              key={post._id}
              post={post}
            />
          ))}
        </div>
      </section>
    </main>
  );
}
