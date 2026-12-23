// @vitest-environment jsdom

import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { AppealFormProvider } from "../src/context/AppealFormProvider";
import { useAppealForm } from "../src/context/AppealFormContext";
import type {
  AppealFormContextValue,
  AppealReceipt,
  AppealSubmitter
} from "../src/context/AppealFormContext";

afterEach(cleanup);

const receipt: AppealReceipt = {
  id: "demo-appeal-1",
  status: "submitted"
};

function renderForm(
  onSubmit = vi.fn<AppealSubmitter>().mockResolvedValue(receipt)
) {
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <AppealFormProvider dossierId="himass" onSubmit={onSubmit}>
        {children}
      </AppealFormProvider>
    );
  }

  return {
    ...renderHook(() => useAppealForm(), { wrapper: Wrapper }),
    onSubmit
  };
}

function fillForm(result: { current: AppealFormContextValue }) {
  act(() => {
    result.current.updateField("reason", "procedural");
    result.current.updateField(
      "description",
      "Academic demonstration request for a fictional case review."
    );
    result.current.updateField("confirmation", true);
  });
}

describe("Appeal FormContext", () => {
  it("starts with empty fields bound to the dossier", () => {
    const { result } = renderForm();

    expect(result.current.values).toEqual({
      dossierId: "himass",
      reason: "",
      description: "",
      evidenceReference: "",
      confirmation: false
    });

    expect(result.current.isValid).toBe(false);
    expect(result.current.submission.status).toBe("idle");
  });

  it("derives validity from updated field values", () => {
    const { result } = renderForm();

    fillForm(result);

    expect(result.current.isValid).toBe(true);
    expect(result.current.errors).toEqual({});
  });

  it("resets the form while preserving its dossier", () => {
    const { result } = renderForm();

    fillForm(result);

    act(() => {
      result.current.resetForm();
    });

    expect(result.current.values.dossierId).toBe("himass");
    expect(result.current.values.reason).toBe("");
    expect(result.current.values.confirmation).toBe(false);
    expect(result.current.isValid).toBe(false);
  });

  it("does not submit an invalid form", async () => {
    const { result, onSubmit } = renderForm();

    await act(async () => {
      await result.current.submitAppeal();
    });

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("blocks simultaneous duplicate submissions", async () => {
    let complete!: (value: AppealReceipt) => void;

    const onSubmit = vi.fn<AppealSubmitter>(() =>
      new Promise(resolve => {
        complete = resolve;
      })
    );

    const { result } = renderForm(onSubmit);
    fillForm(result);

    let first!: Promise<void>;
    let second!: Promise<void>;

    act(() => {
      first = result.current.submitAppeal();
      second = result.current.submitAppeal();
    });

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        dossierId: "himass",
        clientRequestId: expect.any(String)
      }),
      expect.any(AbortSignal)
    );

    expect(result.current.submission.status).toBe("submitting");

    await act(async () => {
      complete(receipt);
      await Promise.all([first, second]);
    });

    expect(result.current.submission.status).toBe("success");
    expect(result.current.submission.result).toEqual(receipt);
  });

  it("rejects access outside its provider", () => {
    expect(() => renderHook(() => useAppealForm()))
      .toThrow("useAppealForm must be used within AppealFormProvider");
  });
});
