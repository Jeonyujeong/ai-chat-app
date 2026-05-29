import type {
  McpCatalogResult,
  McpConnectionSnapshot,
  McpExecuteKind,
} from "@/lib/mcp/types";

export type McpTransport = "streamable-http" | "stdio";

export type McpServerConfig = {
  id: string;
  name: string;
  transport: McpTransport;
  url: string;
  description: string;
  enabled: boolean;
  headersText: string;
  command: string;
  argsText: string;
  envText: string;
  createdAt: string;
  updatedAt: string;
};

export type McpTestKind = McpExecuteKind;

export type McpTestResultLog = {
  id: string;
  serverId: string;
  serverName: string;
  kind: McpTestKind;
  target: string;
  requestText: string;
  responseText?: string;
  errorText?: string;
  latencyMs: number;
  timestamp: string;
};

export type McpInspectorState = {
  version: 1;
  selectedServerId: string | null;
  servers: McpServerConfig[];
  logs: McpTestResultLog[];
};

export type McpImportPayload = {
  version: 1;
  selectedServerId: string | null;
  servers: McpServerConfig[];
  logs?: McpTestResultLog[];
};

export type { McpCatalogResult, McpConnectionSnapshot };

export const MCP_INSPECTOR_STATE_VERSION = 1;
export const MAX_TEST_LOGS = 50;
