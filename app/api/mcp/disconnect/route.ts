import { NextResponse } from "next/server";

import { disconnect } from "@/lib/mcp/connection-manager";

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

  const snapshot = await disconnect(id);
  return NextResponse.json(snapshot);
}
