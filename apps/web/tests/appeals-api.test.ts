import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { submitDossierAppeal } from "../src/services/appeals";
const mockFetch = vi.fn<typeof fetch>();
const input = { dossierId: "himass", reason: "procedural" as const,
  description: "Academic demonstration request for a fictional case review.", evidenceReference: "", confirmation: true,
  clientRequestId: "5c2c992e-5fa2-4f4b-8cda-f742e6890d31" };
const receipt = { id: "33c4c612-f29b-41ab-9d83-137eaefcf341", status: "submitted" };
beforeEach(() => { mockFetch.mockReset(); vi.stubGlobal("fetch", mockFetch); });
afterEach(() => vi.unstubAllGlobals());
describe("Authenticated appeal client", () => {
  it("forwards the bearer token, request identity and signal", async () => {
    mockFetch.mockResolvedValue(Response.json({ appeal: receipt }, { status: 201 }));
    const controller = new AbortController();
    expect(await submitDossierAppeal(input, controller.signal, async () => "test-token")).toEqual(receipt);
    expect(mockFetch).toHaveBeenCalledWith("/api/v2/dossiers/himass/appeals", expect.objectContaining({
      method: "POST", signal: controller.signal, body: JSON.stringify(input),
      headers: expect.objectContaining({ Authorization: "Bearer test-token" })
    }));
  });
  it("does not send a request when obtaining a token fails", async () => {
    await expect(submitDossierAppeal(input, new AbortController().signal, async () => { throw new Error("Sign in required"); })).rejects.toThrow();
    expect(mockFetch).not.toHaveBeenCalled();
  });
  it("rejects a malformed successful response", async () => {
    mockFetch.mockResolvedValue(Response.json({ appeal: { status: "submitted" } }));
    await expect(submitDossierAppeal(input, new AbortController().signal, async () => "token")).rejects.toThrow();
  });
  it("rejects unauthorized submission without exposing server diagnostics", async () => {
    mockFetch.mockResolvedValue(Response.json({ error: "private diagnostic" }, { status: 401 }));
    await expect(submitDossierAppeal(input, new AbortController().signal, async () => "token")).rejects.toThrow("Appeal request failed");
  });
  it("does not submit after cancellation", async () => {
    const controller = new AbortController(); controller.abort();
    await expect(submitDossierAppeal(input, controller.signal, async () => "token")).rejects.toThrow();
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
