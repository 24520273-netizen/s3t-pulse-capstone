import { MockLanguageModelV4 } from "ai/test";



const usage = {
  inputTokens: {
    total: 10,
    noCache: 10,
    cacheRead: undefined,
    cacheWrite: undefined
  },
  outputTokens: {
    total: 10,
    text: 10,
    reasoning: undefined
  }
};

export function createDeterministicQaModel(
  url: string
) {
  let step = 0;

  function callTool(
    name: string,
    input: unknown
  ) {
    return {
      content: [{
        type: "tool-call" as const,
        toolCallType: "function" as const,
        toolCallId: `qa-${step}`,
        toolName: name,
        input: JSON.stringify(input)
      }],
      finishReason: {
        unified: "tool-calls" as const,
        raw: undefined
      },
      usage,
      warnings: []
    };
  }

  return new MockLanguageModelV4({
    doGenerate: async () => {
      step++;

      switch (step) {
        case 1:
          return callTool("audit_wcag_route", { url });

        case 2:
          return callTool("propose_a11y_patch", {
            path: "index.html"
          });
        default:
          return {
            content: [{
              type: "text" as const,
              text: "Targeted repair workflow completed."
            }],
            finishReason: {
              unified: "stop" as const,
              raw: undefined
            },
            usage,
            warnings: []
          };
      }
    }
  });
}
