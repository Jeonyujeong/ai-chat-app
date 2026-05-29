import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

import {
  buildModelCandidates,
  extractRetryAfterSeconds,
  mapErrorCode,
  mapErrorMessage,
  mapErrorStatus,
  parseModelList,
  runChatAgent,
  shouldFallbackToNextModel,
  type ChatTurn,
} from "@/lib/chat/gemini-agent";
import { buildMcpToolRegistry } from "@/lib/chat/mcp-tool-bridge";
import { parseMcpServerInputs } from "@/lib/mcp/parse-server-input";

export const runtime = "nodejs";

const DEFAULT_MODEL = "gemini-2.5-flash";

type ChatRequestBody = {
  messages?: ChatTurn[];
  mcpServers?: unknown;
};

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("[chat.route] request failed", {
      requestId,
      status: 500,
      code: "CONFIG_MISSING",
    });
    return NextResponse.json(
      {
        code: "CONFIG_MISSING",
        message: "GEMINI_API_KEY is not configured on the server.",
      },
      { status: 500 }
    );
  }

  const primaryModel = process.env.LLM_MODEL || DEFAULT_MODEL;
  const configuredFallbackModels = parseModelList(process.env.LLM_FALLBACK_MODELS);
  const modelCandidates = buildModelCandidates(primaryModel, configuredFallbackModels);
  const body = (await request.json()) as ChatRequestBody;
  const messages = body.messages ?? [];
  const mcpServers = parseMcpServerInputs(body.mcpServers);
  const lastUserMessage = [...messages].reverse().find((item) => item.role === "user");

  if (!lastUserMessage?.text?.trim()) {
    console.warn("[chat.route] request rejected", {
      requestId,
      model: primaryModel,
      status: 400,
      code: "INVALID_REQUEST",
    });
    return NextResponse.json(
      {
        code: "INVALID_REQUEST",
        message: "User message is required.",
      },
      { status: 400 }
    );
  }

  try {
    const mcpRegistry =
      mcpServers.length > 0 ? await buildMcpToolRegistry(mcpServers) : null;
    const client = new GoogleGenAI({ apiKey });
    const result = await runChatAgent({
      client,
      modelCandidates,
      messages,
      mcpRegistry,
      shouldFallbackToNextModel,
      mapErrorStatus,
    });

    console.info("[chat.route] request completed", {
      requestId,
      model: result.resolvedModel,
      llmCallCount: result.llmCallCount,
      status: 200,
      mcpToolCount: mcpRegistry?.bindings.length ?? 0,
    });

    return NextResponse.json({
      text: result.text,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "EMPTY_RESPONSE") {
      console.warn("[chat.route] request failed", {
        requestId,
        model: primaryModel,
        status: 502,
        code: "EMPTY_RESPONSE",
      });
      return NextResponse.json(
        {
          code: "EMPTY_RESPONSE",
          message: "Model returned an empty response.",
        },
        { status: 502 }
      );
    }

    const status = mapErrorStatus(error);
    const code = mapErrorCode(status);
    const retryAfterSeconds = status === 429 ? extractRetryAfterSeconds(error) : undefined;
    const message = mapErrorMessage(status, error, retryAfterSeconds);

    console.error("[chat.route] request failed", {
      requestId,
      model: primaryModel,
      modelCandidates,
      status,
      code,
      retryAfterSeconds,
    });

    return NextResponse.json(
      {
        code,
        message,
        retryAfterSeconds,
      },
      { status }
    );
  }
}
