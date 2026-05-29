import { NextResponse } from "next/server";

import { connect } from "@/lib/mcp/connection-manager";
import { parseMcpServerInput } from "@/lib/mcp/parse-server-input";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const config = parseMcpServerInput(body);

  if (!config) {
    return NextResponse.json(
      { code: "INVALID_REQUEST", message: "서버 설정이 올바르지 않습니다." },
      { status: 400 }
    );
  }

  const snapshot = await connect(config);

  if (snapshot.status === "error") {
    return NextResponse.json(snapshot, { status: 502 });
  }

  return NextResponse.json(snapshot);
}
