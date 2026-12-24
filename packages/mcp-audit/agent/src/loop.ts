export const MAX_STEPS = 15;

export type StepOutcome =
  | "continue"
  | "complete"
  | "approval-required";

export type AgentStatus =
  | "completed"
  | "step-limit"
  | "awaiting-approval"
  | "denied"
  | "cancelled";

export type AgentResult = {
  status: AgentStatus;
  steps: number;
};

export type StepExecutor = (
  stepNumber: number
) => Promise<StepOutcome>;

export interface AgentSession {
  run(signal?: AbortSignal): Promise<AgentResult>;

  resume(
    decision: "approve" | "deny",
    signal?: AbortSignal
  ): Promise<AgentResult>;
}

export function createAgentSession(
  executeStep: StepExecutor
): AgentSession {
  let steps = 0;

  let status: AgentStatus | "idle" | "running" =
    "idle";

  let active = false;

  function result(): AgentResult {
    if (status === "idle" || status === "running") {
      throw new Error("Agent has not stopped");
    }

    return { status, steps };
  }

  async function execute(
    signal?: AbortSignal
  ): Promise<AgentResult> {
    if (active) {
      throw new Error("Agent is already running");
    }

    active = true;
    status = "running";

    try {
      while (steps < MAX_STEPS) {
        if (signal?.aborted) {
          status = "cancelled";
          return result();
        }

        steps++;

        const outcome = await executeStep(steps);

        if (signal?.aborted) {
          status = "cancelled";
          return result();
        }

        if (outcome === "complete") {
          status = "completed";
          return result();
        }

        if (steps >= MAX_STEPS) {
          status = "step-limit";
          return result();
        }

        if (outcome === "approval-required") {
          status = "awaiting-approval";
          return result();
        }
      }

      status = "step-limit";
      return result();

    } catch (error) {
      status = "cancelled";
      throw error;

    } finally {
      active = false;
    }
  }

  return {
    async run(signal) {
      if (active) {
        throw new Error("Agent is already running");
      }

      if (status !== "idle") {
        return result();
      }

      return execute(signal);
    },

    async resume(decision, signal) {
      if (active) {
        throw new Error("Agent is already running");
      }

      if (status !== "awaiting-approval") {
        throw new Error("No pending approval");
      }

      if (decision === "deny") {
        status = "denied";
        return result();
      }

      return execute(signal);
    }
  };
}
