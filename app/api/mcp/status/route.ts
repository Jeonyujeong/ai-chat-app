import { NextResponse } from "next/server";

import { getSnapshot } from "@/lib/mcp/connection-manager";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json(
      { code: "INVALID_REQUEST", message: "서버 id가 필요합니다." },
      { status: 400 }
    );
  }

  return NextResponse.json(getSnapshot(id));
}
