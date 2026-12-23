// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { useDossier } from "../src/hooks/useDossier";
import {
  DossierApiError,
  fetchDossier
} from "../src/services/dossiers";
import type { Dossier } from "../src/domain/dossier";

vi.mock("../src/services/dossiers", async importOriginal => {
  const actual =
    await importOriginal<typeof import("../src/services/dossiers")>();

  return {
    ...actual,
    fetchDossier: vi.fn()
  };
});

const load = vi.mocked(fetchDossier);

const demo: Dossier = {
  id: "demo-1",
  playerName: "Demo Player",
  caseId: "DEMO-001",
  category: "Academic demonstration",
  reviewStage: "Pending review",
  status: "Open",
  summary: "Fictional demonstration dossier.",
  evidence: ["Demo evidence reference"]
};

function deferred<T>() {
  let resolve!: (value: T) => void;

  const promise = new Promise<T>(done => {
    resolve = done;
  });

  return { promise, resolve };
}

beforeEach(() => {
  load.mockReset();
  load.mockImplementation(() => new Promise<Dossier>(() => {}));
});

afterEach(cleanup);

describe("Dossier loading lifecycle", () => {
  it("starts with loading and no dossier", () => {
    const { result } = renderHook(() => useDossier("demo-1"));

    expect(result.current.status).toBe("loading");
    expect(result.current.dossier).toBeNull();
  });

  it("loads the requested dossier", async () => {
    load.mockResolvedValue(demo);

    const { result } = renderHook(() => useDossier("demo-1"));

    await waitFor(() => {
      expect(result.current.status).toBe("success");
    });

    expect(result.current.dossier).toEqual(demo);
    expect(load).toHaveBeenCalledWith(
      "demo-1",
      expect.any(AbortSignal)
    );
  });

  it("distinguishes a missing dossier from other errors", async () => {
    load.mockRejectedValue(new DossierApiError(404));

    const { result } = renderHook(() => useDossier("missing"));

    await waitFor(() => {
      expect(result.current.status).toBe("not-found");
    });

    expect(result.current.dossier).toBeNull();
  });

  it("shows a safe message for unexpected failures", async () => {
    load.mockRejectedValue(new Error("Internal diagnostic details"));

    const { result } = renderHook(() => useDossier("demo-1"));

    await waitFor(() => {
      expect(result.current.status).toBe("error");
    });

    expect(result.current.error).toBe("Unable to load dossier.");
    expect(result.current.dossier).toBeNull();
  });

  it("retries a failed request", async () => {
    load
      .mockRejectedValueOnce(new DossierApiError(503))
      .mockResolvedValueOnce(demo);

    const { result } = renderHook(() => useDossier("demo-1"));

    await waitFor(() => {
      expect(result.current.status).toBe("error");
    });

    act(() => {
      result.current.retry();
    });

    await waitFor(() => {
      expect(result.current.status).toBe("success");
    });

    expect(result.current.dossier).toEqual(demo);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("aborts the active request when unmounted", () => {
    const { unmount } = renderHook(() => useDossier("demo-1"));

    const signal = load.mock.calls[0]?.[1];

    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);

    unmount();

    expect(signal?.aborted).toBe(true);
  });

  it("ignores an old response after switching dossiers", async () => {
    const old = deferred<Dossier>();
    const next = { ...demo, id: "demo-2" };

    load
      .mockReturnValueOnce(old.promise)
      .mockResolvedValueOnce(next);

    const { result, rerender } = renderHook(
      ({ id }) => useDossier(id),
      { initialProps: { id: "demo-1" } }
    );

    rerender({ id: "demo-2" });

    await waitFor(() => {
      expect(result.current.dossier?.id).toBe("demo-2");
    });

    await act(async () => {
      old.resolve(demo);
      await old.promise;
    });

    expect(result.current.dossier?.id).toBe("demo-2");
  });
});
