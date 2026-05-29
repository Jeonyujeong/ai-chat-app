import { NextResponse } from "next/server";

import { getClient } from "@/lib/mcp/connection-manager";
import { executeOperation } from "@/lib/mcp/operations";
import type { McpExecuteKind } from "@/lib/mcp/types";

export const runtime = "nodejs";

type ExecuteBody = {
  id: string;
  kind: McpExecuteKind;
  target: string;
  args?: Record<string, unknown>;
};

function parseBody(body: unknown): ExecuteBody | null {
  if (typeof body !== "object" || body === null) {
    return null;
  }

  const value = body as Record<string, unknown>;
  const kind = value.kind;
  if (kind !== "tool" && kind !== "prompt" && kind !== "resource") {
    return null;
  }

  if (typeof value.id !== "string" || !value.id.trim()) {
    return null;
  }
  if (typeof value.target !== "string" || !value.target.trim()) {
    return null;
  }

  const args =
    typeof value.args === "object" && value.args !== null && !Array.isArray(value.args)
      ? (value.args as Record<string, unknown>)
      : undefined;

  return { id: value.id, kind, target: value.target, args };
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = parseBody(body);

  if (!parsed) {
    return NextResponse.json(
      { code: "INVALID_REQUEST", message: "실행 요청이 올바르지 않습니다." },
      { status: 400 }
    );
  }

  const client = getClient(parsed.id);
  if (!client) {
    return NextResponse.json(
      { code: "NOT_CONNECTED", message: "연결된 MCP 서버가 아닙니다. 먼저 연결해 주세요." },
      { status: 409 }
    );
  }

  const startedAt = Date.now();
  try {
    const result = await executeOperation(client, parsed.kind, parsed.target, parsed.args);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        kind: parsed.kind,
        target: parsed.target,
        isError: true,
        errorText: error instanceof Error ? error.message : "실행에 실패했습니다.",
        latencyMs: Date.now() - startedAt,
      },
      { status: 502 }
    );
  }
}
