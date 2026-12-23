import { createContext, useContext } from "react";
import type { AppealValues } from "../domain/appeal";

export type AppealDraft = Omit<AppealValues, "reason"> & {
  reason: string;
};

type EditableFields = Omit<AppealDraft, "dossierId">;

export interface AppealReceipt {
  id: string;
  status: "submitted";
}

export type AppealSubmitter = (
  values: AppealValues & { clientRequestId: string },
  signal: AbortSignal
) => Promise<AppealReceipt>;

export interface AppealFormContextValue {
  values: AppealDraft;
  errors: Partial<Record<keyof AppealDraft, string>>;
  isValid: boolean;
  submission: {
    status: "idle" | "submitting" | "success" | "error";
    error: string;
    result: AppealReceipt | null;
  };
  updateField: <K extends keyof EditableFields>(
    field: K,
    value: EditableFields[K]
  ) => void;
  submitAppeal: () => Promise<void>;
  resetForm: () => void;
}

export const AppealFormContext =
  createContext<AppealFormContextValue | null>(null);

export function useAppealForm() {
  const context = useContext(AppealFormContext);

  if (context === null) {
    throw new Error(
      "useAppealForm must be used within AppealFormProvider"
    );
  }

  return context;
}
