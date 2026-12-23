import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchDossier } from "../src/services/dossiers";

const fetchMock = vi.fn<typeof fetch>();

const demo = {
  id: "demo-1",
  playerName: "Demo Player",
  caseId: "DEMO-001",
  category: "Academic demonstration",
  reviewStage: "Pending review",
  status: "Open",
  summary: "Fictional demonstration dossier.",
  evidence: ["Demo evidence reference"]
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Dossier API response boundary", () => {
  it("loads dossier data and forwards the cancellation signal", async () => {
    fetchMock.mockResolvedValue(jsonResponse({
      dossier: {
        ...demo,
        metrics: {
          incidentSeverity: 40,
          evidenceStrength: 60,
          sanctionSeverity: 80
        },
        slaDurationMs: 10800000,
        deadlineTimestamp: 1800000000000
      },
      serverTimeMs: 1799989200000
    }));

    const controller = new AbortController();

    const result = await fetchDossier(
      "demo-1",
      controller.signal
    );

    expect(result).toMatchObject(demo);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v2/dossiers/demo-1",
      expect.objectContaining({
        signal: controller.signal,
        headers: expect.objectContaining({
          Accept: "application/json"
        })
      })
    );
  });

  it.each([
    null,
    { dossier: { ...demo, playerName: 42 } },
    { dossier: { ...demo, evidence: [42] } }
  ])("rejects malformed response %#", async body => {
    fetchMock.mockResolvedValue(jsonResponse(body));

    await expect(fetchDossier(
      "demo-1",
      new AbortController().signal
    )).rejects.toThrow("Invalid dossier response");
  });

  it.each([404, 503])(
    "preserves HTTP status %s",
    async status => {
      fetchMock.mockResolvedValue(jsonResponse({
        error: "Internal diagnostic details"
      }, status));

      await expect(fetchDossier(
        "demo-1",
        new AbortController().signal
      )).rejects.toMatchObject({
        name: "DossierApiError",
        status,
        message: "Dossier request failed"
      });
    }
  );

  it("rejects a successful response containing invalid JSON", async () => {
    fetchMock.mockResolvedValue(new Response("not-json", {
      status: 200
    }));

    await expect(fetchDossier(
      "demo-1",
      new AbortController().signal
    )).rejects.toThrow("Invalid dossier response");
  });

  it("rejects a dossier belonging to another route", async () => {
    fetchMock.mockResolvedValue(jsonResponse({
      dossier: { ...demo, id: "demo-2" },
      serverTimeMs: 1800000000000
    }));

    await expect(fetchDossier(
      "demo-1",
      new AbortController().signal
    )).rejects.toThrow("Invalid dossier response");
  });

  it("preserves cancellation errors", async () => {
    const aborted = new DOMException(
      "Request aborted",
      "AbortError"
    );

    fetchMock.mockRejectedValue(aborted);

    await expect(fetchDossier(
      "demo-1",
      new AbortController().signal
    )).rejects.toBe(aborted);
  });
});
