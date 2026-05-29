export type McpTransportKind = "streamable-http" | "stdio";

export type McpConnectionStatus = "disconnected" | "connecting" | "connected" | "error";

export type McpServerInput = {
  id: string;
  name: string;
  transport: McpTransportKind;
  url: string;
  headersText: string;
  command: string;
  argsText: string;
  envText: string;
};

export type McpServerInfo = {
  name: string;
  version: string;
};

export type McpCapabilities = {
  tools: boolean;
  prompts: boolean;
  resources: boolean;
};

export type McpConnectionSnapshot = {
  id: string;
  status: McpConnectionStatus;
  serverInfo: McpServerInfo | null;
  capabilities: McpCapabilities | null;
  instructions: string | null;
  error: string | null;
  connectedAt: string | null;
};

export type McpPromptArgument = {
  name: string;
  description?: string;
  required?: boolean;
};

export type McpPromptInfo = {
  name: string;
  title?: string;
  description?: string;
  arguments: McpPromptArgument[];
};

export type McpResourceInfo = {
  uri: string;
  name?: string;
  title?: string;
  description?: string;
  mimeType?: string;
};

export type McpResourceTemplateInfo = {
  uriTemplate: string;
  name?: string;
  description?: string;
  mimeType?: string;
};

export type McpToolInfo = {
  name: string;
  title?: string;
  description?: string;
  inputSchema: Record<string, unknown>;
};

export type McpCatalogResult = {
  tools: McpToolInfo[];
  prompts: McpPromptInfo[];
  resources: McpResourceInfo[];
  resourceTemplates: McpResourceTemplateInfo[];
};

export type McpExecuteKind = "tool" | "prompt" | "resource";

export type McpExecuteRequest = {
  id: string;
  kind: McpExecuteKind;
  target: string;
  args?: Record<string, unknown>;
};

export type McpExecuteResult = {
  ok: boolean;
  kind: McpExecuteKind;
  target: string;
  responseText?: string;
  structured?: unknown;
  isError?: boolean;
  errorText?: string;
  latencyMs: number;
};

export type McpApiError = {
  code: string;
  message: string;
};
