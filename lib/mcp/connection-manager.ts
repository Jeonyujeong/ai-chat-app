import { Client } from "@modelcontextprotocol/sdk/client/index.js";

import { createTransport } from "./transport";
import type {
  McpCapabilities,
  McpConnectionSnapshot,
  McpConnectionStatus,
  McpServerInfo,
  McpServerInput,
} from "./types";

type Connection = {
  id: string;
  client: Client;
  status: McpConnectionStatus;
  serverInfo: McpServerInfo | null;
  capabilities: McpCapabilities | null;
  instructions: string | null;
  error: string | null;
  connectedAt: string | null;
};

type ManagerStore = {
  connections: Map<string, Connection>;
};

const GLOBAL_KEY = Symbol.for("ai-chat-app.mcp.connection-manager");

function getStore(): ManagerStore {
  const globalRef = globalThis as typeof globalThis & {
    [GLOBAL_KEY]?: ManagerStore;
  };

  if (!globalRef[GLOBAL_KEY]) {
    globalRef[GLOBAL_KEY] = { connections: new Map() };
  }

  return globalRef[GLOBAL_KEY];
}

function toCapabilities(client: Client): McpCapabilities | null {
  const serverCapabilities = client.getServerCapabilities();
  if (!serverCapabilities) {
    return null;
  }

  return {
    tools: Boolean(serverCapabilities.tools),
    prompts: Boolean(serverCapabilities.prompts),
    resources: Boolean(serverCapabilities.resources),
  };
}

function toServerInfo(client: Client): McpServerInfo | null {
  const version = client.getServerVersion();
  if (!version) {
    return null;
  }

  return {
    name: version.name,
    version: version.version,
  };
}

function snapshotFromConnection(connection: Connection): McpConnectionSnapshot {
  return {
    id: connection.id,
    status: connection.status,
    serverInfo: connection.serverInfo,
    capabilities: connection.capabilities,
    instructions: connection.instructions,
    error: connection.error,
    connectedAt: connection.connectedAt,
  };
}

export function getSnapshot(id: string): McpConnectionSnapshot {
  const connection = getStore().connections.get(id);
  if (!connection) {
    return {
      id,
      status: "disconnected",
      serverInfo: null,
      capabilities: null,
      instructions: null,
      error: null,
      connectedAt: null,
    };
  }

  return snapshotFromConnection(connection);
}

export function getClient(id: string): Client | null {
  const connection = getStore().connections.get(id);
  if (!connection || connection.status !== "connected") {
    return null;
  }
  return connection.client;
}

export async function connect(config: McpServerInput): Promise<McpConnectionSnapshot> {
  const store = getStore();

  const existing = store.connections.get(config.id);
  if (existing) {
    try {
      await existing.client.close();
    } catch {
      // Ignore close errors when re-connecting.
    }
    store.connections.delete(config.id);
  }

  const client = new Client(
    { name: "ai-chat-app-inspector", version: "0.1.0" },
    { capabilities: {} }
  );

  const connection: Connection = {
    id: config.id,
    client,
    status: "connecting",
    serverInfo: null,
    capabilities: null,
    instructions: null,
    error: null,
    connectedAt: null,
  };
  store.connections.set(config.id, connection);

  try {
    const transport = createTransport(config);

    client.onclose = () => {
      const current = store.connections.get(config.id);
      if (current && current.client === client) {
        current.status = "disconnected";
        current.connectedAt = null;
      }
    };

    await client.connect(transport);

    connection.status = "connected";
    connection.serverInfo = toServerInfo(client);
    connection.capabilities = toCapabilities(client);
    connection.instructions = client.getInstructions() ?? null;
    connection.error = null;
    connection.connectedAt = new Date().toISOString();

    return snapshotFromConnection(connection);
  } catch (error) {
    connection.status = "error";
    connection.error = error instanceof Error ? error.message : "연결에 실패했습니다.";
    connection.connectedAt = null;

    try {
      await client.close();
    } catch {
      // Ignore.
    }

    return snapshotFromConnection(connection);
  }
}

export async function disconnect(id: string): Promise<McpConnectionSnapshot> {
  const store = getStore();
  const connection = store.connections.get(id);

  if (connection) {
    try {
      await connection.client.close();
    } catch {
      // Ignore close errors.
    }
    store.connections.delete(id);
  }

  return {
    id,
    status: "disconnected",
    serverInfo: null,
    capabilities: null,
    instructions: null,
    error: null,
    connectedAt: null,
  };
}
