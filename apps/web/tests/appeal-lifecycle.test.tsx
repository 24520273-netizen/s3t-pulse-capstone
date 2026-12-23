// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { AppealFormProvider } from "../src/context/AppealFormProvider";
import { useAppealForm } from "../src/context/AppealFormContext";
import type { AppealFormContextValue, AppealSubmitter } from "../src/context/AppealFormContext";
afterEach(cleanup);
function setup(onSubmit: AppealSubmitter) {
  function Wrapper({ children }: { children: ReactNode }) {
    return <AppealFormProvider dossierId="himass" onSubmit={onSubmit}>{children}</AppealFormProvider>;
  }
  return renderHook(() => useAppealForm(), { wrapper: Wrapper });
}
function fill(result: { current: AppealFormContextValue }) {
  act(() => {
    result.current.updateField("reason", "procedural");
    result.current.updateField("description", "Academic demonstration request for a fictional case review.");
    result.current.updateField("confirmation", true);
  });
}
describe("Appeal request lifecycle", () => {
  it("aborts an in-flight submission when the provider unmounts", () => {
    const submit = vi.fn<AppealSubmitter>(() => new Promise(() => {}));
    const { result, unmount } = setup(submit); fill(result);
    act(() => { void result.current.submitAppeal(); });
    const signal = submit.mock.calls[0][1];
    expect(signal.aborted).toBe(false);
    unmount();
    expect(signal.aborted).toBe(true);
  });
  it("blocks a previously captured submission callback after success", async () => {
    const submit = vi.fn<AppealSubmitter>().mockResolvedValue({ id: "demo-receipt", status: "submitted" });
    const { result } = setup(submit); fill(result);
    const send = result.current.submitAppeal;
    await act(async () => { await send(); });
    await act(async () => { await send(); });
    expect(submit).toHaveBeenCalledTimes(1);
  });
});
