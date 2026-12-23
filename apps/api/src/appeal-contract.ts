import { z } from "zod";
const fields = {
  dossierId: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  reason: z.enum(["disproportionate", "new-evidence", "procedural", "other"]),
  description: z.string().trim().min(30).max(1000),
  evidenceReference: z.string().trim().max(300),
  confirmation: z.boolean().refine(value => value, "Confirmation is required.")
};
export const appealRequestSchema = z.strictObject({
  ...fields,
  clientRequestId: z.string().uuid()
}).superRefine((values, context) => {
  if (values.reason === "new-evidence" && !values.evidenceReference) {
    context.addIssue({ code: "custom", path: ["evidenceReference"],
      message: "Evidence reference is required for new evidence." });
  }
});
export const appealReceiptSchema = z.strictObject({
  id: z.string().uuid(), status: z.literal("submitted")
});
export const appealResponseSchema = z.strictObject({ appeal: appealReceiptSchema });
export type AppealRequest = z.infer<typeof appealRequestSchema>;
export type AppealReceipt = z.infer<typeof appealReceiptSchema>;
