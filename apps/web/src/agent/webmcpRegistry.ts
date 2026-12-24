import { z } from "zod";
import { dossierSchema } from "../domain/dossier";
import { reelSchema } from "../domain/reel";
import { getFpsStatus } from "../utils/telemetry";
import { isAllowedSourceReference } from "./appealSecurity";
import type { SupportedRuntime } from "./webmcpCompatibility";

const dossierId = z.string().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/);
export const draftSchema = z.strictObject({
  dossierId,
  reason: z.enum(["disproportionate", "new-evidence", "procedural", "other"]),
  description: z.string().trim().min(30).max(1000),
  evidenceReference: z.string().trim().max(300).refine(isAllowedSourceReference)
}).refine(draft => draft.reason !== "new-evidence" || !!draft.evidenceReference);
export type BrowserAppealDraft = z.infer<typeof draftSchema>;
const errorSchema = z.strictObject({ ok: z.literal(false), status: z.enum(["invalid_input", "invalid_response", "canceled", "rejected", "consent_unavailable", "api_error", "not_found"]) });
const success = <T extends z.ZodType>(data: T) => z.strictObject({ ok: z.literal(true), data });
const timelineOutput = z.union([errorSchema, success(z.strictObject({ dossier: dossierSchema.strict(), timestampComparisonAvailable: z.literal(false), disclaimer: z.string() }))]);
const telemetryOutput = z.union([errorSchema, success(z.strictObject({ reel: reelSchema, fpsStability: z.enum(["NOMINAL", "MARGINAL", "DESYNC", "UNAVAILABLE"]), disclaimer: z.string() }))]);
const appealOutput = z.union([errorSchema, success(z.strictObject({ status: z.literal("staged"), draft: draftSchema, disclaimer: z.string() }))]);
export interface BrowserTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  annotations: { readOnlyHint: boolean; consequentialHint: boolean; untrustedContentHint: boolean };
  execute(input: unknown, options: { signal: AbortSignal }): Promise<unknown>;
}
export interface BrowserToolPorts {
  fetchDossier(id: string, signal: AbortSignal): Promise<unknown>;
  fetchReels(signal: AbortSignal): Promise<unknown>;
  confirm?: (message: string) => unknown;
  stageDraft(draft: BrowserAppealDraft): void;
}
const failure = (status: z.infer<typeof errorSchema>["status"]) => errorSchema.parse({ ok: false, status });

// Reuses Lab5 registry, telemetry, timeline and appeal validation/consent sequence.
export function createWebMcpTools(ports: BrowserToolPorts): BrowserTool[] {
  function tool<I extends z.ZodType, O extends z.ZodType>(name: string, description: string, input: I, output: O, readOnly: boolean, run: (value: z.output<I>, signal: AbortSignal) => Promise<unknown>): BrowserTool {
    return {
      name, description, inputSchema: z.toJSONSchema(input, { unrepresentable: "any" }), outputSchema: z.toJSONSchema(output, { unrepresentable: "any" }),
      annotations: { readOnlyHint: readOnly, consequentialHint: !readOnly, untrustedContentHint: true },
      async execute(value, { signal }) {
        const parsed = input.safeParse(value);
        if (!parsed.success) return failure("invalid_input");
        if (signal.aborted) return failure("canceled");
        try {
          const result = await run(parsed.data, signal);
          if (signal.aborted) return failure("canceled");
          const validated = output.safeParse(result);
          return validated.success ? validated.data : failure("invalid_response");
        } catch {
          return failure(signal.aborted ? "canceled" : "api_error");
        }
      }
    };
  }
  async function readDossier(id: string, signal: AbortSignal) {
    const parsed = dossierSchema.strict().safeParse(await ports.fetchDossier(id, signal));
    return parsed.success && parsed.data.id === id ? parsed.data : null;
  }
  return [
    tool("queryEvidenceTelemetry", "Read existing reel telemetry. All telemetry is explicitly synthetic teaching data.", z.strictObject({ reelId: z.string().regex(/^[a-fA-F0-9]{24}$/) }), telemetryOutput, true, async ({ reelId }, signal) => {
      const parsed = z.array(reelSchema).safeParse(await ports.fetchReels(signal));
      if (!parsed.success) return failure("invalid_response");
      const reel = parsed.data.find(item => item._id === reelId);
      return reel ? { ok: true, data: { reel, fpsStability: getFpsStatus(reel.fps), disclaimer: "Synthetic teaching telemetry; not verified gameplay evidence." } } : failure("not_found");
    }),
    tool("compareBanTimeline", "Read actual dossier evidence. Timestamp comparison is unavailable because the capstone has no timestamped ban/handcam records.", z.strictObject({ dossierId }), timelineOutput, true, async ({ dossierId: id }, signal) => {
      const dossier = await readDossier(id, signal);
      return dossier ? { ok: true, data: { dossier, timestampComparisonAvailable: false, disclaimer: "Fictional teaching dossier. No ban or handcam timeline was verified." } } : failure("invalid_response");
    }),
    tool("draftCommunityAppeal", "Review and stage a local appeal draft after browser modal confirmation. Does not submit or publish. Existing authenticated form remains required.", draftSchema, appealOutput, false, async (draft, signal) => {
      if (!ports.confirm) return failure("consent_unavailable");
      if (!await readDossier(draft.dossierId, signal)) return failure("invalid_response");
      if (signal.aborted) return failure("canceled");
      let approved: unknown;
      try { approved = ports.confirm(`Stage this local appeal draft? Nothing will be submitted.\n\nDossier: ${draft.dossierId}\nReason: ${draft.reason}\nDescription: ${draft.description}\nEvidence: ${draft.evidenceReference}`); }
      catch { return failure("consent_unavailable"); }
      if (signal.aborted) return failure("canceled");
      if (approved !== true) return failure("rejected");
      const result = appealOutput.parse({ ok: true, data: { status: "staged", draft, disclaimer: "Local draft only. Review and submit using the authenticated appeal form." } });
      ports.stageDraft({ ...draft });
      return result;
    })
  ];
}

export function registerWebMcpTools(runtime: SupportedRuntime, tools: BrowserTool[]) {
  const controller = new AbortController();
  const ready = Promise.resolve().then(async () => {
    if (controller.signal.aborted) return false;
    try {
      await Promise.all(tools.map(tool => {
        const execute: BrowserTool["execute"] = (input, options) => tool.execute(input, { signal: AbortSignal.any([controller.signal, options.signal]) });
        const definition = runtime.api === "toolManager" ? {
          name: tool.name, execute,
          naturalLanguageProperties: { description: tool.description, inputSchema: tool.inputSchema, outputSchema: tool.outputSchema,
            annotations: { effectHint: tool.annotations.readOnlyHint ? "none" : "modifies", outputTrustHint: "untrusted", audienceHint: "user" } }
        } : { ...tool, execute };
        return runtime.manager.registerTool(definition, { signal: controller.signal });
      }));
      return !controller.signal.aborted;
    } catch (error) { controller.abort(); throw error; }
  });
  return { ready, signal: controller.signal, cleanup: () => controller.abort() };
}
