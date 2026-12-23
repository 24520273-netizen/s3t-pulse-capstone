import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { appealSchema } from "../domain/appeal";
import { AppealFormContext } from "./AppealFormContext";
import type { AppealDraft, AppealFormContextValue, AppealSubmitter } from "./AppealFormContext";

type Props = { dossierId: string; onSubmit: AppealSubmitter; children: ReactNode };
function emptyValues(dossierId: string): AppealDraft {
  return { dossierId, reason: "", description: "", evidenceReference: "", confirmation: false };
}
const idle = { status: "idle", error: "", result: null } as const;

export function AppealFormProvider(props: Props) {
  return <AppealFormSession key={props.dossierId} {...props} />;
}

function AppealFormSession({ dossierId, onSubmit, children }: Props) {
  const [values, setValues] = useState(() => emptyValues(dossierId));
  const [submission, setSubmission] = useState<AppealFormContextValue["submission"]>(idle);
  const lock = useRef(false);
  const completed = useRef(false);
  const requestId = useRef<string | null>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      activeRequest.current?.abort();
    };
  }, []);

  const parsed = appealSchema.safeParse(values);
  const errors: AppealFormContextValue["errors"] = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === "dossierId" || field === "reason" || field === "description" ||
          field === "evidenceReference" || field === "confirmation") {
        errors[field] ??= issue.message;
      }
    }
  }

  const updateField: AppealFormContextValue["updateField"] = (field, value) => {
    if (lock.current || !["reason", "description", "evidenceReference", "confirmation"].includes(field)) return;
    requestId.current = null;
    completed.current = false;
    setValues(previous => ({ ...previous, [field]: value }));
    setSubmission(idle);
  };

  async function submitAppeal() {
    const input = appealSchema.safeParse(values);
    if (!input.success || lock.current || completed.current) return;
    lock.current = true;
    const controller = new AbortController();
    activeRequest.current = controller;
    try {
      requestId.current ??= crypto.randomUUID();
      setSubmission({ status: "submitting", error: "", result: null });
      const result = await onSubmit({ ...input.data, clientRequestId: requestId.current }, controller.signal);
      if (!controller.signal.aborted && mounted.current) {
        completed.current = true;
        setSubmission({ status: "success", error: "", result });
      }
    } catch {
      if (!controller.signal.aborted && mounted.current) {
        setSubmission({
          status: "error",
          error: "Unable to submit appeal. Sign in on Evidence Feed and retry.",
          result: null
        });
      }
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
      lock.current = false;
    }
  }

  function resetForm() {
    if (lock.current) return;
    requestId.current = null;
    completed.current = false;
    setValues(emptyValues(dossierId));
    setSubmission(idle);
  }

  return (
    <AppealFormContext.Provider value={{ values, errors, isValid: parsed.success,
      submission, updateField, submitAppeal, resetForm }}>
      {children}
    </AppealFormContext.Provider>
  );
}
