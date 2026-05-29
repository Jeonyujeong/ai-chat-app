import {
  MCP_INSPECTOR_STATE_VERSION,
  MAX_TEST_LOGS,
  type McpImportPayload,
  type McpInspectorState,
  type McpServerConfig,
  type McpTestResultLog,
} from "@/components/mcp-inspector/types";
import { getDeviceId } from "@/lib/device-id";
import { createClient } from "@/lib/supabase/client";
import {
  clearLegacyMcpStorage,
  readLegacyMcpState,
} from "@/lib/supabase/migrate-from-local-storage";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isServer(value: unknown): value is McpServerConfig {
  if (!isObject(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.transport === "string" &&
    typeof value.url === "string" &&
    typeof value.description === "string" &&
    typeof value.enabled === "boolean" &&
    typeof value.headersText === "string" &&
    typeof value.command === "string" &&
    typeof value.argsText === "string" &&
    typeof value.envText === "string" &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
}

export function createDefaultState(): McpInspectorState {
  return {
    version: MCP_INSPECTOR_STATE_VERSION,
    selectedServerId: null,
    servers: [],
    logs: [],
  };
}

function mapServerRow(row: {
  id: string;
  name: string;
  transport: string;
  url: string;
  description: string;
  enabled: boolean;
  headers_text: string;
  command: string;
  args_text: string;
  env_text: string;
  created_at: string;
  updated_at: string;
}): McpServerConfig {
  return {
    id: row.id,
    name: row.name,
    transport: row.transport as McpServerConfig["transport"],
    url: row.url,
    description: row.description,
    enabled: row.enabled,
    headersText: row.headers_text,
    command: row.command,
    argsText: row.args_text,
    envText: row.env_text,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapLogRow(row: {
  id: string;
  server_id: string;
  server_name: string;
  kind: string;
  target: string;
  request_text: string;
  response_text: string | null;
  error_text: string | null;
  latency_ms: number;
  logged_at: string;
}): McpTestResultLog {
  return {
    id: row.id,
    serverId: row.server_id,
    serverName: row.server_name,
    kind: row.kind as McpTestResultLog["kind"],
    target: row.target,
    requestText: row.request_text,
    responseText: row.response_text ?? undefined,
    errorText: row.error_text ?? undefined,
    latencyMs: row.latency_ms,
    timestamp: row.logged_at,
  };
}

async function importLegacyMcpState(legacy: McpInspectorState): Promise<McpInspectorState> {
  await saveInspectorState(legacy);
  clearLegacyMcpStorage();
  return legacy;
}

export async function loadInspectorState(): Promise<McpInspectorState> {
  if (typeof window === "undefined") {
    return createDefaultState();
  }

  const deviceId = getDeviceId();
  const supabase = createClient();

  const { data: serverRows, error: serverError } = await supabase
    .from("mcp_servers")
    .select("*")
    .eq("device_id", deviceId)
    .order("updated_at", { ascending: false });

  if (serverError) {
    throw serverError;
  }

  if (!serverRows || serverRows.length === 0) {
    const legacy = readLegacyMcpState();
    if (legacy) {
      return importLegacyMcpState(legacy);
    }

    return createDefaultState();
  }

  const { data: logRows, error: logError } = await supabase
    .from("mcp_test_logs")
    .select("*")
    .eq("device_id", deviceId)
    .order("logged_at", { ascending: false })
    .limit(MAX_TEST_LOGS);

  if (logError) {
    throw logError;
  }

  const { data: preferences, error: prefError } = await supabase
    .from("device_preferences")
    .select("selected_server_id")
    .eq("device_id", deviceId)
    .maybeSingle();

  if (prefError) {
    throw prefError;
  }

  const selectedServerId = preferences?.selected_server_id ?? null;
  const servers = serverRows.map(mapServerRow);
  const logs = (logRows ?? []).map(mapLogRow);

  return {
    version: MCP_INSPECTOR_STATE_VERSION,
    selectedServerId:
      selectedServerId && servers.some((server) => server.id === selectedServerId)
        ? selectedServerId
        : null,
    servers,
    logs,
  };
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let pendingSave: McpInspectorState | null = null;

async function flushInspectorState(state: McpInspectorState): Promise<void> {
  const deviceId = getDeviceId();
  const supabase = createClient();
  const servers = state.servers;
  const logs = state.logs.slice(0, MAX_TEST_LOGS);
  const keepServerIds = servers.map((server) => server.id);

  const { data: existingServers, error: existingError } = await supabase
    .from("mcp_servers")
    .select("id")
    .eq("device_id", deviceId);

  if (existingError) {
    throw existingError;
  }

  const deleteServerIds =
    existingServers?.filter((row) => !keepServerIds.includes(row.id)).map((row) => row.id) ?? [];

  if (deleteServerIds.length > 0) {
    const { error: deleteError } = await supabase
      .from("mcp_servers")
      .delete()
      .in("id", deleteServerIds);
    if (deleteError) {
      throw deleteError;
    }
  }

  if (servers.length > 0) {
    const serverRows = servers.map((server) => ({
      id: server.id,
      device_id: deviceId,
      name: server.name,
      transport: server.transport,
      url: server.url,
      description: server.description,
      enabled: server.enabled,
      headers_text: server.headersText,
      command: server.command,
      args_text: server.argsText,
      env_text: server.envText,
      created_at: server.createdAt,
      updated_at: server.updatedAt,
    }));

    const { error: serverError } = await supabase.from("mcp_servers").upsert(serverRows);
    if (serverError) {
      throw serverError;
    }
  }

  const { error: deleteLogsError } = await supabase
    .from("mcp_test_logs")
    .delete()
    .eq("device_id", deviceId);
  if (deleteLogsError) {
    throw deleteLogsError;
  }

  if (logs.length > 0) {
    const logRows = logs.map((log) => ({
      id: log.id,
      device_id: deviceId,
      server_id: log.serverId,
      server_name: log.serverName,
      kind: log.kind,
      target: log.target,
      request_text: log.requestText,
      response_text: log.responseText ?? null,
      error_text: log.errorText ?? null,
      latency_ms: log.latencyMs,
      logged_at: log.timestamp,
    }));

    const { error: logError } = await supabase.from("mcp_test_logs").insert(logRows);
    if (logError) {
      throw logError;
    }
  }

  const { error: prefError } = await supabase.from("device_preferences").upsert({
    device_id: deviceId,
    selected_server_id: state.selectedServerId,
  });
  if (prefError) {
    throw prefError;
  }
}

export function saveInspectorState(state: McpInspectorState): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }

  pendingSave = state;

  if (saveTimer) {
    clearTimeout(saveTimer);
  }

  return new Promise((resolve, reject) => {
    saveTimer = setTimeout(() => {
      const payload = pendingSave;
      pendingSave = null;
      saveTimer = null;

      if (!payload) {
        resolve();
        return;
      }

      flushInspectorState(payload).then(resolve).catch(reject);
    }, 300);
  });
}

export function createExportBlob(state: McpInspectorState): Blob {
  const payload: McpImportPayload = {
    version: MCP_INSPECTOR_STATE_VERSION,
    selectedServerId: state.selectedServerId,
    servers: state.servers,
    logs: state.logs,
  };
  return new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
}

export function parseImportPayload(payload: unknown): McpImportPayload {
  if (!isObject(payload)) {
    throw new Error("JSON 객체 형식이 아닙니다.");
  }
  if (payload.version !== MCP_INSPECTOR_STATE_VERSION) {
    throw new Error("지원하지 않는 inspector export 버전입니다.");
  }
  if (!Array.isArray(payload.servers) || !payload.servers.every(isServer)) {
    throw new Error("servers 필드 형식이 올바르지 않습니다.");
  }

  const selectedServerId =
    payload.selectedServerId === null || typeof payload.selectedServerId === "string"
      ? payload.selectedServerId
      : null;

  return {
    version: MCP_INSPECTOR_STATE_VERSION,
    selectedServerId,
    servers: payload.servers,
    logs: Array.isArray(payload.logs) ? payload.logs : [],
  };
}
