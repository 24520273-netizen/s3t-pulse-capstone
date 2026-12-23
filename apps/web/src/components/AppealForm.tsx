import { useId } from "react";
import { APPEAL_REASONS } from "../domain/appeal";
import { useAppealForm } from "../context/AppealFormContext";

export function AppealForm({ playerName }: { playerName: string }) {
  const prefix = useId();
  const { values, errors, isValid, submission, updateField, submitAppeal, resetForm } = useAppealForm();
  const busy = submission.status === "submitting";
  const errorId = (name: string) => `${prefix}-${name}-error`;
  return (
    <section aria-labelledby={`${prefix}-heading`}>
      <h2 id={`${prefix}-heading`}>Submit an appeal</h2>
      <p>Request a fictional case review for {playerName}. Sign in on Evidence Feed before submitting.</p>
      <form noValidate onSubmit={event => { event.preventDefault(); void submitAppeal(); }}>
        <fieldset className="appeal-fields" disabled={busy}>
          <legend>Appeal information</legend>
          <label htmlFor={`${prefix}-reason`}>Appeal reason</label>
          <select id={`${prefix}-reason`} value={values.reason} required
            aria-invalid={Boolean(errors.reason)} aria-describedby={errors.reason ? errorId("reason") : undefined}
            onChange={event => updateField("reason", event.target.value)}>
            <option value="">Select a reason</option>
            {APPEAL_REASONS.map(reason => <option key={reason.value} value={reason.value}>{reason.label}</option>)}
          </select>
          {errors.reason && <p id={errorId("reason")}>{errors.reason}</p>}
          <label htmlFor={`${prefix}-description`}>Description</label>
          <textarea id={`${prefix}-description`} value={values.description} required minLength={30} maxLength={1000}
            aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? errorId("description") : undefined}
            onChange={event => updateField("description", event.target.value)} />
          {errors.description && <p id={errorId("description")}>{errors.description}</p>}
          <label htmlFor={`${prefix}-evidence`}>Evidence reference</label>
          <input id={`${prefix}-evidence`} value={values.evidenceReference} maxLength={300}
            required={values.reason === "new-evidence"} aria-invalid={Boolean(errors.evidenceReference)}
            aria-describedby={errors.evidenceReference ? errorId("evidenceReference") : undefined}
            onChange={event => updateField("evidenceReference", event.target.value)} />
          {errors.evidenceReference && <p id={errorId("evidenceReference")}>{errors.evidenceReference}</p>}
          <label className="appeal-confirmation" htmlFor={`${prefix}-confirmation`}>
            <input id={`${prefix}-confirmation`} type="checkbox" checked={values.confirmation} required
              aria-invalid={Boolean(errors.confirmation)} aria-describedby={errors.confirmation ? errorId("confirmation") : undefined}
              onChange={event => updateField("confirmation", event.target.checked)} />
            I confirm this request is for academic demonstration.
          </label>
          {errors.confirmation && <p id={errorId("confirmation")}>{errors.confirmation}</p>}
          <button type="submit" disabled={!isValid || busy || submission.status === "success"}>
            {busy ? "Submitting..." : "Submit appeal"}
          </button>
          <button type="button" onClick={resetForm}>Reset form</button>
        </fieldset>
      </form>
      <div role="status" aria-live="polite">
        {busy && <p>Submitting appeal...</p>}
        {submission.status === "success" && <p>Appeal submitted. Reference: {submission.result?.id}</p>}
      </div>
      {submission.status === "error" && <p role="alert">{submission.error}</p>}
    </section>
  );
}
