import type { McpServerInput, McpTransportKind } from "./types";

export function parseMcpServerInput(body: unknown): McpServerInput | null {
  if (typeof body !== "object" || body === null) {
    return null;
  }

  const value = body as Record<string, unknown>;
  const transport = value.transport;
  if (transport !== "streamable-http" && transport !== "stdio") {
    return null;
  }

  if (typeof value.id !== "string" || !value.id.trim()) {
    return null;
  }

  return {
    id: value.id,
    name: typeof value.name === "string" ? value.name : value.id,
    transport: transport as McpTransportKind,
    url: typeof value.url === "string" ? value.url : "",
    headersText: typeof value.headersText === "string" ? value.headersText : "",
    command: typeof value.command === "string" ? value.command : "",
    argsText: typeof value.argsText === "string" ? value.argsText : "",
    envText: typeof value.envText === "string" ? value.envText : "",
  };
}

export function parseMcpServerInputs(value: unknown): McpServerInput[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => parseMcpServerInput(item))
    .filter((item): item is McpServerInput => item !== null);
}
