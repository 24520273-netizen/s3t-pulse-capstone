import { z } from "zod";

export const APPEAL_REASONS = [
  { value: "disproportionate", label: "Disproportionate sanction" },
  { value: "new-evidence", label: "New evidence" },
  { value: "procedural", label: "Procedural concern" },
  { value: "other", label: "Other" }
] as const;

export const appealSchema = z.strictObject({
  dossierId: z.string()
    .trim()
    .min(1, "A dossier is required.")
    .max(128)
    .regex(/^[a-zA-Z0-9_-]+$/),

  reason: z.enum([
    "disproportionate",
    "new-evidence",
    "procedural",
    "other"
  ]),

  description: z.string()
    .trim()
    .min(30, "Description must contain at least 30 characters.")
    .max(1000, "Description must not exceed 1000 characters."),

  evidenceReference: z.string()
    .trim()
    .max(300, "Evidence reference must not exceed 300 characters."),

  confirmation: z.boolean()
    .refine(value => value, "Confirmation is required.")
}).superRefine((values, context) => {
  if (
    values.reason === "new-evidence" &&
    !values.evidenceReference
  ) {
    context.addIssue({
      code: "custom",
      path: ["evidenceReference"],
      message: "Evidence reference is required for new evidence."
    });
  }
});

export type AppealValues = z.infer<typeof appealSchema>;
