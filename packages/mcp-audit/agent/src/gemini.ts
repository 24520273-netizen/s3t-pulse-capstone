import {
  createGoogleGenerativeAI
} from "@ai-sdk/google";

import {
  GoogleGenAI,
  FunctionCallingConfigMode
} from "@google/genai";

import {
  emptyInputSchema
} from "../../server/src/tools/schemas.js";

import type { McpCaller } from "./qa-agent.js";

export function createGeminiClients(
  env = process.env
) {
  const apiKey = env.GEMINI_API_KEY?.trim();
  const modelId = env.GEMINI_MODEL?.trim();

  if (!apiKey || !modelId) {
    throw new Error(
      "GEMINI_API_KEY and GEMINI_MODEL are required"
    );
  }

  const provider =
    createGoogleGenerativeAI({ apiKey });

  return {
    model: provider(modelId),
    native: new GoogleGenAI({ apiKey }),
    modelId
  };
}

export async function dispatchGeminiCall(
  call: {
    name?: string;
    args?: unknown;
  },
  mcp: McpCaller
) {
  if (call.name !== "scan_env_secrets") {
    throw new Error("Gemini tool not allowed");
  }

  const args = emptyInputSchema.parse(
    call.args ?? {}
  );

  return mcp("scan_env_secrets", args);
}

export async function runNativeGeminiProbe(
  native: GoogleGenAI,
  modelId: string,
  mcp: McpCaller
) {
  const response = await native.models.generateContent({
    model: modelId,
    contents: "Call scan_env_secrets to inspect the workspace for exposed secrets.",
    config: {
      automaticFunctionCalling: {
        disable: true
      },
      tools: [{
        functionDeclarations: [{
          name: "scan_env_secrets",
          description: "Scan the approved workspace for masked secret findings.",
          parametersJsonSchema: {
            type: "object",
            properties: {},
            additionalProperties: false
          }
        }]
      }],
      toolConfig: {
        functionCallingConfig: {
          mode: FunctionCallingConfigMode.ANY,
          allowedFunctionNames: ["scan_env_secrets"]
        }
      }
    }
  });

  const calls = response.functionCalls ?? [];

  if (calls.length !== 1) {
    throw new Error("Expected one read-only tool call");
  }

  return dispatchGeminiCall(calls[0], mcp);
}
