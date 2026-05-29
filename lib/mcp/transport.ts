import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";

import type { McpServerInput } from "./types";

export class McpConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "McpConfigError";
  }
}

function parseJsonRecord(label: string, raw: string): Record<string, string> {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {};
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new McpConfigError(`${label}는 올바른 JSON 형식이어야 합니다.`);
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new McpConfigError(`${label}는 JSON 객체여야 합니다.`);
  }

  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(parsed)) {
    result[key] = typeof value === "string" ? value : String(value);
  }
  return result;
}

function parseArgs(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    // Fall back to whitespace-separated tokens for convenience.
    return trimmed.split(/\s+/);
  }

  if (!Array.isArray(parsed)) {
    throw new McpConfigError("args는 JSON 배열이어야 합니다.");
  }

  return parsed.map((item) => (typeof item === "string" ? item : String(item)));
}

export function createTransport(config: McpServerInput): Transport {
  if (config.transport === "streamable-http") {
    const url = config.url.trim();
    if (!url) {
      throw new McpConfigError("Streamable HTTP transport에는 URL이 필요합니다.");
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      throw new McpConfigError("URL 형식이 올바르지 않습니다.");
    }

    const headers = parseJsonRecord("headers", config.headersText);
    return new StreamableHTTPClientTransport(parsedUrl, {
      requestInit: Object.keys(headers).length > 0 ? { headers } : undefined,
    });
  }

  if (config.transport === "stdio") {
    const command = config.command.trim();
    if (!command) {
      throw new McpConfigError("STDIO transport에는 command가 필요합니다.");
    }

    const args = parseArgs(config.argsText);
    const env = parseJsonRecord("env", config.envText);

    return new StdioClientTransport({
      command,
      args,
      env: Object.keys(env).length > 0 ? env : undefined,
      stderr: "pipe",
    });
  }

  throw new McpConfigError(`지원하지 않는 transport입니다: ${config.transport}`);
}
