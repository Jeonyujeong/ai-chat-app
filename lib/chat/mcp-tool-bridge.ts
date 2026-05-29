import type { FunctionDeclaration } from "@google/genai";

import { connect, getClient } from "@/lib/mcp/connection-manager";
import { executeOperation, listTools } from "@/lib/mcp/operations";
import type { McpServerInput, McpToolInfo } from "@/lib/mcp/types";

export type McpToolBinding = {
  serverId: string;
  serverName: string;
  toolName: string;
  geminiName: string;
  tool: McpToolInfo;
};

export type McpToolRegistry = {
  bindings: McpToolBinding[];
  declarations: FunctionDeclaration[];
  resolve: (geminiName: string) => McpToolBinding | undefined;
};

const TOOLS_CACHE_TTL_MS = 60_000;

type ToolsCacheEntry = {
  signature: string;
  tools: McpToolInfo[];
  expiresAt: number;
};

const TOOLS_CACHE_KEY = Symbol.for("ai-chat-app.mcp.tools-cache");

function getToolsCache(): Map<string, ToolsCacheEntry> {
  const globalRef = globalThis as typeof globalThis & {
    [TOOLS_CACHE_KEY]?: Map<string, ToolsCacheEntry>;
  };

  if (!globalRef[TOOLS_CACHE_KEY]) {
    globalRef[TOOLS_CACHE_KEY] = new Map();
  }

  return globalRef[TOOLS_CACHE_KEY];
}

function serverSignature(server: McpServerInput): string {
  return JSON.stringify([
    server.transport,
    server.url,
    server.command,
    server.argsText,
    server.headersText,
    server.envText,
  ]);
}

function sanitizeSegment(value: string, maxLength: number): string {
  return value.replaceAll(/[^a-zA-Z0-9_.:-]/g, "_").slice(0, maxLength);
}

export function toGeminiToolName(serverId: string, toolName: string): string {
  const safeServer = sanitizeSegment(serverId, 40);
  const safeTool = sanitizeSegment(toolName, 80);
  return `mcp_${safeServer}_${safeTool}`;
}

function toFunctionDeclaration(binding: McpToolBinding): FunctionDeclaration {
  const schema = binding.tool.inputSchema;
  const hasSchema =
    typeof schema === "object" && schema !== null && Object.keys(schema).length > 0;

  return {
    name: binding.geminiName,
    description:
      binding.tool.description ??
      binding.tool.title ??
      `${binding.toolName} (${binding.serverName})`,
    parametersJsonSchema: hasSchema ? schema : { type: "object", properties: {} },
  };
}

async function ensureConnected(server: McpServerInput) {
  const existing = getClient(server.id);
  if (existing) {
    return existing;
  }

  const snapshot = await connect(server);
  if (snapshot.status !== "connected") {
    return null;
  }

  return getClient(server.id);
}

async function getToolsForServer(server: McpServerInput): Promise<McpToolInfo[]> {
  const cache = getToolsCache();
  const signature = serverSignature(server);
  const cached = cache.get(server.id);

  if (cached && cached.signature === signature && cached.expiresAt > Date.now()) {
    return cached.tools;
  }

  const client = await ensureConnected(server);
  if (!client) {
    return [];
  }

  const tools = await listTools(client);
  cache.set(server.id, {
    signature,
    tools,
    expiresAt: Date.now() + TOOLS_CACHE_TTL_MS,
  });

  return tools;
}

export async function buildMcpToolRegistry(
  servers: McpServerInput[]
): Promise<McpToolRegistry> {
  const bindings: McpToolBinding[] = [];

  for (const server of servers) {
    try {
      const tools = await getToolsForServer(server);
      for (const tool of tools) {
        const geminiName = toGeminiToolName(server.id, tool.name);
        bindings.push({
          serverId: server.id,
          serverName: server.name,
          toolName: tool.name,
          geminiName,
          tool,
        });
      }
    } catch {
      // Skip servers that fail to connect or list tools.
    }
  }

  const bindingByGeminiName = new Map(bindings.map((binding) => [binding.geminiName, binding]));

  return {
    bindings,
    declarations: bindings.map(toFunctionDeclaration),
    resolve: (geminiName: string) => bindingByGeminiName.get(geminiName),
  };
}

export async function executeMcpToolBinding(
  binding: McpToolBinding,
  args: Record<string, unknown> | undefined
): Promise<string> {
  const client = getClient(binding.serverId);
  if (!client) {
    return `MCP server "${binding.serverName}" is not connected.`;
  }

  try {
    const result = await executeOperation(client, "tool", binding.toolName, args);
    if (result.isError || !result.ok) {
      return result.errorText ?? result.responseText ?? "Tool execution failed.";
    }
    return result.responseText ?? JSON.stringify(result.structured ?? {}, null, 2);
  } catch (error) {
    return error instanceof Error ? error.message : "Tool execution failed.";
  }
}
