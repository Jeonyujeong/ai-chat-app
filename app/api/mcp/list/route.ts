import { NextResponse } from "next/server";

import { getClient } from "@/lib/mcp/connection-manager";
import { listCatalog } from "@/lib/mcp/operations";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const id =
    typeof body === "object" && body !== null && typeof (body as { id?: unknown }).id === "string"
      ? (body as { id: string }).id
      : null;

  if (!id) {
    return NextResponse.json(
      { code: "INVALID_REQUEST", message: "서버 id가 필요합니다." },
      { status: 400 }
    );
  }

  const client = getClient(id);
  if (!client) {
    return NextResponse.json(
      { code: "NOT_CONNECTED", message: "연결된 MCP 서버가 아닙니다. 먼저 연결해 주세요." },
      { status: 409 }
    );
  }

  try {
    const catalog = await listCatalog(client);
    return NextResponse.json(catalog);
  } catch (error) {
    return NextResponse.json(
      {
        code: "LIST_FAILED",
        message: error instanceof Error ? error.message : "목록 조회에 실패했습니다.",
      },
      { status: 502 }
    );
  }
}
