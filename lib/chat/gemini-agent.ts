import {
  GoogleGenAI,
  createPartFromFunctionCall,
  createPartFromFunctionResponse,
  type Content,
  type FunctionCall,
  type FunctionDeclaration,
  type GenerateContentResponse,
} from "@google/genai";

import type { McpToolRegistry } from "@/lib/chat/mcp-tool-bridge";
import { executeMcpToolBinding } from "@/lib/chat/mcp-tool-bridge";

export type ChatTurn = {
  role: "user" | "assistant";
  text: string;
};

export type ChatAgentResult = {
  text: string;
  resolvedModel: string;
  llmCallCount: number;
};

const MAX_CONTEXT_MESSAGES = 12;
const MAX_TRANSIENT_MODEL_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 700;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientModelError(status: number, error: unknown): boolean {
  if (status === 429 || (status >= 500 && status < 600)) {
    return true;
  }

  if (error instanceof Error) {
    return /unavailable|high demand|temporarily|try again later/i.test(error.message);
  }

  return false;
}

function buildSystemInstruction(mcpToolCount: number): string {
  const lines = [
    "You are a helpful AI assistant inside a chat application.",
    "Keep answers concise and clear.",
  ];

  if (mcpToolCount > 0) {
    lines.push(
      "External MCP tools are available. Use them when they help answer the user accurately.",
      "After tool results are returned, synthesize a clear natural-language answer."
    );
  }

  return lines.join("\n");
}

function toContents(messages: ChatTurn[]): Content[] {
  return messages.slice(-MAX_CONTEXT_MESSAGES).map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.text }],
  }));
}

function buildToolDeclarations(mcpRegistry: McpToolRegistry | null): FunctionDeclaration[] {
  return mcpRegistry?.declarations ?? [];
}

async function executeFunctionCall(
  call: FunctionCall,
  mcpRegistry: McpToolRegistry | null
): Promise<{ output: string }> {
  const name = call.name ?? "";

  const binding = mcpRegistry?.resolve(name);
  if (binding) {
    const output = await executeMcpToolBinding(binding, call.args);
    return { output };
  }

  return { output: `Unknown tool: ${name}` };
}

function modelPartsFromResponse(response: GenerateContentResponse, calls: FunctionCall[]) {
  const parts = response.candidates?.[0]?.content?.parts;
  if (parts?.length) {
    return parts;
  }

  return calls.map((call) =>
    createPartFromFunctionCall(call.name ?? "unknown_tool", call.args ?? {})
  );
}

async function generateWithModelFallback(input: {
  client: GoogleGenAI;
  modelCandidates: string[];
  contents: Content[];
  config: {
    systemInstruction: string;
    tools?: { functionDeclarations: FunctionDeclaration[] }[];
  };
  shouldFallbackToNextModel: (status: number, error: unknown) => boolean;
  mapErrorStatus: (error: unknown) => number;
  preferredModel?: string;
}): Promise<{ response: GenerateContentResponse; resolvedModel: string; llmCallCount: number }> {
  const {
    client,
    modelCandidates,
    contents,
    config,
    shouldFallbackToNextModel,
    mapErrorStatus,
    preferredModel,
  } = input;

  const orderedModels =
    preferredModel && modelCandidates.includes(preferredModel)
      ? [preferredModel, ...modelCandidates.filter((model) => model !== preferredModel)]
      : modelCandidates;

  let llmCallCount = 0;
  let lastModelError: unknown;
  const attemptedModels: string[] = [];

  for (const candidateModel of orderedModels) {
    attemptedModels.push(candidateModel);
    for (let retry = 0; retry <= MAX_TRANSIENT_MODEL_RETRIES; retry += 1) {
      llmCallCount += 1;

      try {
        const response = await client.models.generateContent({
          model: candidateModel,
          contents,
          config,
        });

        return { response, resolvedModel: candidateModel, llmCallCount };
      } catch (error) {
        lastModelError = error;
        const status = mapErrorStatus(error);
        const canRetrySameModel =
          retry < MAX_TRANSIENT_MODEL_RETRIES && isTransientModelError(status, error);

        if (canRetrySameModel) {
          await sleep(RETRY_BASE_DELAY_MS * (retry + 1));
          continue;
        }

        const canFallback =
          attemptedModels.length < orderedModels.length &&
          shouldFallbackToNextModel(status, error);

        if (canFallback) {
          break;
        }

        throw error;
      }
    }
  }

  throw lastModelError ?? new Error("Model call failed without response.");
}

export async function runChatAgent(input: {
  client: GoogleGenAI;
  modelCandidates: string[];
  messages: ChatTurn[];
  mcpRegistry: McpToolRegistry | null;
  shouldFallbackToNextModel: (status: number, error: unknown) => boolean;
  mapErrorStatus: (error: unknown) => number;
}): Promise<ChatAgentResult> {
  const {
    client,
    modelCandidates,
    messages,
    mcpRegistry,
    shouldFallbackToNextModel,
    mapErrorStatus,
  } = input;

  const baseContents = toContents(messages);
  const declarations = buildToolDeclarations(mcpRegistry);
  const systemInstruction = buildSystemInstruction(mcpRegistry?.bindings.length ?? 0);
  const toolsConfig = declarations.length > 0 ? [{ functionDeclarations: declarations }] : undefined;

  const firstCall = await generateWithModelFallback({
    client,
    modelCandidates,
    contents: baseContents,
    config: {
      systemInstruction,
      tools: toolsConfig,
    },
    shouldFallbackToNextModel,
    mapErrorStatus,
  });

  let llmCallCount = firstCall.llmCallCount;
  const firstResponse = firstCall.response;
  let resolvedModel = firstCall.resolvedModel;

  const functionCalls = firstResponse.functionCalls ?? [];
  if (functionCalls.length === 0) {
    const text = firstResponse.text?.trim();
    if (!text) {
      throw new Error("EMPTY_RESPONSE");
    }

    return { text, resolvedModel, llmCallCount };
  }

  const toolResults = await Promise.all(
    functionCalls.map((call) => executeFunctionCall(call, mcpRegistry))
  );

  const followUpContents: Content[] = [
    ...baseContents,
    {
      role: "model",
      parts: modelPartsFromResponse(firstResponse, functionCalls),
    },
    {
      role: "user",
      parts: functionCalls.map((call, index) =>
        createPartFromFunctionResponse(call.id ?? "", call.name ?? "unknown_tool", {
          output: toolResults[index]?.output ?? "Tool execution failed.",
        })
      ),
    },
  ];

  const finalCall = await generateWithModelFallback({
    client,
    modelCandidates,
    contents: followUpContents,
    config: { systemInstruction },
    shouldFallbackToNextModel,
    mapErrorStatus,
    preferredModel: resolvedModel,
  });

  llmCallCount += finalCall.llmCallCount;
  resolvedModel = finalCall.resolvedModel;

  const text = finalCall.response.text?.trim();
  if (!text) {
    throw new Error("EMPTY_RESPONSE");
  }

  return {
    text,
    resolvedModel,
    llmCallCount,
  };
}

export function parseModelList(value: string | undefined): string[] {
  if (!value) {
    return [];
  }

  return value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function uniqueModels(models: string[]): string[] {
  return [...new Set(models)];
}

export function buildModelCandidates(primaryModel: string, configuredFallbackModels: string[]): string[] {
  const defaultFallbackModels = primaryModel.toLowerCase().includes("flash-lite")
    ? ["gemini-2.5-flash"]
    : [];
  return uniqueModels([primaryModel, ...configuredFallbackModels, ...defaultFallbackModels]);
}

export function shouldFallbackToNextModel(status: number, error: unknown): boolean {
  if (status === 429 || (status >= 500 && status < 600)) {
    return true;
  }

  if (status === 400 && error instanceof Error) {
    return /resource_exhausted|quota|rate.?limit/i.test(error.message);
  }

  return false;
}

export function mapErrorStatus(error: unknown): number {
  if (
    typeof error === "object" &&
    error !== null &&
    "error" in error &&
    typeof error.error === "object" &&
    error.error !== null &&
    "code" in error.error &&
    typeof error.error.code === "number"
  ) {
    return error.error.code;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number"
  ) {
    return error.status;
  }

  return 500;
}

export function mapErrorCode(status: number): string {
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 429) return "RATE_LIMITED";
  if (status >= 500) return "UPSTREAM_ERROR";
  return "REQUEST_FAILED";
}

function parseRetryDelaySeconds(value: string): number | undefined {
  const match = value.match(/^(\d+(?:\.\d+)?)s$/i);
  if (!match) {
    return undefined;
  }

  return Math.max(1, Math.ceil(Number(match[1])));
}

export function extractRetryAfterSeconds(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) {
    return undefined;
  }

  if ("retryDelay" in error && typeof error.retryDelay === "string") {
    const parsed = parseRetryDelaySeconds(error.retryDelay);
    if (parsed) {
      return parsed;
    }
  }

  const details: unknown[] = [];
  if ("details" in error && Array.isArray(error.details)) {
    details.push(...error.details);
  }
  if (
    "error" in error &&
    typeof error.error === "object" &&
    error.error !== null &&
    "details" in error.error &&
    Array.isArray(error.error.details)
  ) {
    details.push(...error.error.details);
  }

  for (const detail of details) {
    if (
      typeof detail === "object" &&
      detail !== null &&
      "retryDelay" in detail &&
      typeof detail.retryDelay === "string"
    ) {
      const parsed = parseRetryDelaySeconds(detail.retryDelay);
      if (parsed) {
        return parsed;
      }
    }
  }

  if ("message" in error && typeof error.message === "string") {
    const retryMatch = error.message.match(/retry in (\d+(?:\.\d+)?)s/i);
    if (retryMatch) {
      return Math.max(1, Math.ceil(Number(retryMatch[1])));
    }
  }

  return undefined;
}

export function mapErrorMessage(status: number, error: unknown, retryAfterSeconds?: number): string {
  if (status === 429) {
    if (retryAfterSeconds) {
      return `요청 한도를 초과했습니다. 약 ${retryAfterSeconds}초 후 다시 시도해 주세요.`;
    }
    return "요청 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.";
  }

  if (status === 503) {
    return "현재 모델 요청이 많아 일시적으로 지연되고 있습니다. 잠시 후 다시 시도해 주세요.";
  }

  return error instanceof Error ? error.message : "Failed to generate response.";
}
