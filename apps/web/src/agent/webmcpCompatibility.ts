export interface ToolManagerPort {
  registerTool(tool: unknown, options: { signal: AbortSignal }): unknown;
}
export type SupportedRuntime = { api: "toolManager" | "document"; manager: ToolManagerPort };
function manager(value: unknown): value is ToolManagerPort {
  return typeof value === "object" && value !== null && "registerTool" in value && typeof value.registerTool === "function";
}
export function detectWebMcpSupport(
  currentWindow: { toolManager?: unknown } = typeof window === "undefined" ? {} : window as Window & { toolManager?: unknown },
  currentDocument: { modelContext?: unknown } = typeof document === "undefined" ? {} : document as Document & { modelContext?: unknown }
): (SupportedRuntime & { available: true }) | { available: false; api: null } {
  if (manager(currentWindow.toolManager)) return { available: true, api: "toolManager", manager: currentWindow.toolManager };
  if (manager(currentDocument.modelContext)) return { available: true, api: "document", manager: currentDocument.modelContext };
  return { available: false, api: null };
}
