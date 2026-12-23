import { useEffect, useId, useRef, useState } from "react";
import type { AuthPort } from "../auth";
import type { Reel } from "../domain/reel";
import { useClientAuth } from "../context/ClientAuthContext";
import {
  endorseReel,
  EndorsementRequestError
} from "../services/endorsements";

export function EndorseButton({ reel }: { reel: Reel }) {
  const { auth, user } = useClientAuth();

  if (!auth || !user) {
    return (
      <div>
        <p>Endorsements: {reel.endorsements}</p>
        <button
          type="button"
          aria-label={`Endorse reel: ${reel.title}`}
          disabled
        >
          Endorse
        </button>
        <p><a href="/evidence">Sign in to endorse</a></p>
      </div>
    );
  }

  return (
    <EndorseSession
      key={`${reel._id}:${user.uid}`}
      reel={reel}
      auth={auth}
    />
  );
}

function EndorseSession({
  reel,
  auth
}: {
  reel: Reel;
  auth: AuthPort;
}) {
  const messageId = useId();
  const lock = useRef(false);
  const completed = useRef(false);
  const mounted = useRef(true);
  const active = useRef<AbortController | null>(null);

  const [status, setStatus] =
    useState<"idle" | "pending" | "done">("idle");

  const [updated, setUpdated] = useState<Reel | null>(null);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
      active.current?.abort();
    };
  }, []);

  async function submit() {
    if (lock.current || completed.current) return;

    lock.current = true;
    const controller = new AbortController();
    active.current = controller;

    setStatus("pending");
    setMessage("");
    setIsError(false);

    try {
      const result = await endorseReel(
        reel._id,
        controller.signal,
        () => auth.getToken()
      );

      if (!mounted.current || controller.signal.aborted) return;

      completed.current = true;
      setUpdated(result);
      setStatus("done");
      setMessage("Endorsement recorded.");
    } catch (error: unknown) {
      if (!mounted.current || controller.signal.aborted) return;

      if (
        error instanceof EndorsementRequestError &&
        error.status === 409
      ) {
        completed.current = true;
        setStatus("done");
        setMessage("Already endorsed this reel.");
      } else {
        setStatus("idle");
        setIsError(true);
        setMessage(
          "Unable to record endorsement. Check sign-in and retry."
        );
      }
    } finally {
      lock.current = false;

      if (active.current === controller) {
        active.current = null;
      }
    }
  }

  const count = Math.max(
    reel.endorsements,
    updated?.endorsements ?? 0
  );

  return (
    <div>
      <p>Endorsements: {count}</p>

      <button
        type="button"
        aria-label={`Endorse reel: ${reel.title}`}
        aria-busy={status === "pending"}
        aria-describedby={message ? messageId : undefined}
        disabled={status === "pending" || status === "done"}
        onClick={() => { void submit(); }}
      >
        {status === "pending"
          ? "Submitting..."
          : status === "done"
            ? "Recorded"
            : "Endorse"}
      </button>

      {message && (
        <p
          id={messageId}
          role={isError ? "alert" : "status"}
        >
          {message}
        </p>
      )}
    </div>
  );
}
