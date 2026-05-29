"use client";

import type {
  McpCatalogResult,
  McpConnectionSnapshot,
  McpExecuteKind,
  McpExecuteResult,
} from "@/lib/mcp/types";

import type { McpServerConfig } from "./types";

function toServerInput(server: McpServerConfig) {
  return {
    id: server.id,
    name: server.name,
    transport: server.transport,
    url: server.url,
    headersText: server.headersText,
    command: server.command,
    argsText: server.argsText,
    envText: server.envText,
  };
}

async function parseError(response: Response): Promise<string> {
  const payload = (await response.json().catch(() => null)) as
    | { message?: string; errorText?: string }
    | null;
  return payload?.message || payload?.errorText || `요청이 실패했습니다 (${response.status}).`;
}

export async function connectServer(server: McpServerConfig): Promise<McpConnectionSnapshot> {
  const response = await fetch("/api/mcp/connect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toServerInput(server)),
  });

  const snapshot = (await response.json().catch(() => null)) as McpConnectionSnapshot | null;
  if (!snapshot) {
    throw new Error(await parseError(response));
  }
  return snapshot;
}

export async function disconnectServer(id: string): Promise<McpConnectionSnapshot> {
  const response = await fetch("/api/mcp/disconnect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return (await response.json()) as McpConnectionSnapshot;
}

export async function fetchStatus(id: string): Promise<McpConnectionSnapshot> {
  const response = await fetch(`/api/mcp/status?id=${encodeURIComponent(id)}`);
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return (await response.json()) as McpConnectionSnapshot;
}

export async function fetchCatalog(id: string): Promise<McpCatalogResult> {
  const response = await fetch("/api/mcp/list", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return (await response.json()) as McpCatalogResult;
}

export async function executeTarget(input: {
  id: string;
  kind: McpExecuteKind;
  target: string;
  args?: Record<string, unknown>;
}): Promise<McpExecuteResult> {
  const response = await fetch("/api/mcp/execute", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  const result = (await response.json().catch(() => null)) as McpExecuteResult | null;
  if (!result) {
    throw new Error(await parseError(response));
  }
  return result;
}
