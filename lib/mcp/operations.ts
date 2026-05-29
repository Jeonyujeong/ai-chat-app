import type { Client } from "@modelcontextprotocol/sdk/client/index.js";

import type {
  McpCatalogResult,
  McpExecuteKind,
  McpExecuteResult,
  McpPromptInfo,
  McpResourceInfo,
  McpResourceTemplateInfo,
  McpToolInfo,
} from "./types";

type ContentBlock = {
  type?: string;
  text?: string;
  [key: string]: unknown;
};

function stringifyContent(content: unknown): string {
  if (!Array.isArray(content)) {
    return JSON.stringify(content, null, 2);
  }

  const parts = content.map((block: ContentBlock) => {
    if (block && block.type === "text" && typeof block.text === "string") {
      return block.text;
    }
    return JSON.stringify(block, null, 2);
  });

  return parts.join("\n");
}

async function safeList<T>(
  capable: boolean,
  loader: () => Promise<T>,
  fallback: T
): Promise<T> {
  if (!capable) {
    return fallback;
  }
  try {
    return await loader();
  } catch {
    return fallback;
  }
}

export async function listTools(client: Client): Promise<McpToolInfo[]> {
  const capabilities = client.getServerCapabilities();

  return safeList<McpToolInfo[]>(
    Boolean(capabilities?.tools),
    async () => {
      const result = await client.listTools();
      return result.tools.map((tool) => ({
        name: tool.name,
        title: tool.title,
        description: tool.description,
        inputSchema: (tool.inputSchema ?? {}) as Record<string, unknown>,
      }));
    },
    []
  );
}

export async function listCatalog(client: Client): Promise<McpCatalogResult> {
  const capabilities = client.getServerCapabilities();

  const tools = await safeList<McpToolInfo[]>(
    Boolean(capabilities?.tools),
    async () => {
      const result = await client.listTools();
      return result.tools.map((tool) => ({
        name: tool.name,
        title: tool.title,
        description: tool.description,
        inputSchema: (tool.inputSchema ?? {}) as Record<string, unknown>,
      }));
    },
    []
  );

  const prompts = await safeList<McpPromptInfo[]>(
    Boolean(capabilities?.prompts),
    async () => {
      const result = await client.listPrompts();
      return result.prompts.map((prompt) => ({
        name: prompt.name,
        title: prompt.title,
        description: prompt.description,
        arguments: (prompt.arguments ?? []).map((arg) => ({
          name: arg.name,
          description: arg.description,
          required: arg.required,
        })),
      }));
    },
    []
  );

  const resources = await safeList<McpResourceInfo[]>(
    Boolean(capabilities?.resources),
    async () => {
      const result = await client.listResources();
      return result.resources.map((resource) => ({
        uri: resource.uri,
        name: resource.name,
        title: resource.title,
        description: resource.description,
        mimeType: resource.mimeType,
      }));
    },
    []
  );

  const resourceTemplates = await safeList<McpResourceTemplateInfo[]>(
    Boolean(capabilities?.resources),
    async () => {
      const result = await client.listResourceTemplates();
      return result.resourceTemplates.map((template) => ({
        uriTemplate: template.uriTemplate,
        name: template.name,
        description: template.description,
        mimeType: template.mimeType,
      }));
    },
    []
  );

  return { tools, prompts, resources, resourceTemplates };
}

function toStringRecord(args: Record<string, unknown> | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!args) {
    return result;
  }
  for (const [key, value] of Object.entries(args)) {
    result[key] = typeof value === "string" ? value : JSON.stringify(value);
  }
  return result;
}

export async function executeOperation(
  client: Client,
  kind: McpExecuteKind,
  target: string,
  args: Record<string, unknown> | undefined
): Promise<McpExecuteResult> {
  const startedAt = Date.now();

  if (kind === "tool") {
    const result = await client.callTool({ name: target, arguments: args ?? {} });
    return {
      ok: true,
      kind,
      target,
      responseText: stringifyContent(result.content),
      structured: result.structuredContent,
      isError: Boolean(result.isError),
      latencyMs: Date.now() - startedAt,
    };
  }

  if (kind === "prompt") {
    const result = await client.getPrompt({ name: target, arguments: toStringRecord(args) });
    return {
      ok: true,
      kind,
      target,
      responseText: stringifyContent(result.messages.map((message) => message.content)),
      structured: result,
      latencyMs: Date.now() - startedAt,
    };
  }

  const result = await client.readResource({ uri: target });
  return {
    ok: true,
    kind,
    target,
    responseText: stringifyContent(result.contents),
    structured: result,
    latencyMs: Date.now() - startedAt,
  };
}
