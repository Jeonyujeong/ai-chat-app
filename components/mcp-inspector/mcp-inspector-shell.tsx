"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { CatalogPanel } from "./catalog-panel";
import { ServerEditorPanel } from "./server-editor-panel";
import { ServerListPanel, type ServerDraft } from "./server-list-panel";
import {
  createExportBlob,
  createDefaultState,
  loadInspectorState,
  parseImportPayload,
  saveInspectorState,
} from "./storage";
import { TestPanel } from "./test-panel";
import { useMcpConnection } from "./use-mcp-connection";
import {
  MAX_TEST_LOGS,
  type McpInspectorState,
  type McpServerConfig,
  type McpTestKind,
  type McpTestResultLog,
} from "./types";

type CatalogTab = "tools" | "prompts" | "resources";

function createEmptyDraft(): ServerDraft {
  return {
    id: "",
    name: "",
    transport: "streamable-http",
    url: "",
    description: "",
    enabled: true,
    headersText: "",
    command: "",
    argsText: "",
    envText: "",
  };
}

function draftFromServer(server: McpServerConfig): ServerDraft {
  return {
    id: server.id,
    name: server.name,
    transport: server.transport,
    url: server.url,
    description: server.description,
    enabled: server.enabled,
    headersText: server.headersText,
    command: server.command,
    argsText: server.argsText,
    envText: server.envText,
  };
}

function createServerFromDraft(draft: ServerDraft): McpServerConfig {
  const now = new Date().toISOString();
  return {
    ...draft,
    id: draft.id.trim(),
    name: draft.name.trim(),
    url: draft.url.trim(),
    description: draft.description.trim(),
    createdAt: now,
    updatedAt: now,
  };
}

function slugifyName(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "");
}

export function McpInspectorShell() {
  const [isHydrated, setIsHydrated] = useState(false);
  const [state, setState] = useState<McpInspectorState>(createDefaultState());
  const [draft, setDraft] = useState<ServerDraft>(createEmptyDraft());
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [serverError, setServerError] = useState<string | null>(null);
  const [activeCatalogTab, setActiveCatalogTab] = useState<CatalogTab>("tools");
  const [testKind, setTestKind] = useState<McpTestKind>("tool");
  const [testTarget, setTestTarget] = useState("");
  const [testPayloadText, setTestPayloadText] = useState("");
  const [isRunningTest, setIsRunningTest] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [backupBeforeImport, setBackupBeforeImport] = useState(true);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const hasAutoReconnectRunRef = useRef(false);

  const connection = useMcpConnection();

  useEffect(() => {
    let cancelled = false;

    loadInspectorState()
      .then((nextState) => {
        if (!cancelled) {
          setState(nextState);
          setIsHydrated(true);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          const message =
            error instanceof Error ? error.message : "Failed to load MCP settings from Supabase.";
          setStorageError(message);
          setIsHydrated(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }
    saveInspectorState(state).catch((error) => {
      const message =
        error instanceof Error ? error.message : "Failed to save MCP settings to Supabase.";
      setStorageError(message);
    });
  }, [isHydrated, state]);

  useEffect(() => {
    if (!isHydrated || hasAutoReconnectRunRef.current) {
      return;
    }

    hasAutoReconnectRunRef.current = true;
    const enabledServers = state.servers.filter((server) => server.enabled);
    let isCancelled = false;

    async function reconnectEnabledServers() {
      for (const server of enabledServers) {
        if (isCancelled) {
          return;
        }

        const status = connection.getStatus(server.id).status;
        if (status === "connected" || status === "connecting") {
          continue;
        }

        await connection.connect(server);
      }
    }

    void reconnectEnabledServers();

    return () => {
      isCancelled = true;
    };
  }, [connection, isHydrated, state.servers]);

  const selectedServer = useMemo(
    () => state.servers.find((server) => server.id === state.selectedServerId) ?? null,
    [state.selectedServerId, state.servers]
  );

  const selectedStatus = selectedServer ? connection.getStatus(selectedServer.id) : null;
  const isSelectedConnected = selectedStatus?.status === "connected";
  const catalog = selectedServer ? connection.catalogs[selectedServer.id] ?? null : null;
  const isCatalogLoading = Boolean(selectedServer) && connection.busyServerId === selectedServer?.id;

  function setDraftField<K extends keyof ServerDraft>(field: K, value: ServerDraft[K]) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function startCreateMode() {
    setState((current) => ({ ...current, selectedServerId: null }));
    setFormMode("create");
    setDraft(createEmptyDraft());
    setServerError(null);
  }

  function selectServer(id: string) {
    const server = state.servers.find((item) => item.id === id);
    if (!server) {
      return;
    }

    setState((current) => ({ ...current, selectedServerId: id }));
    setDraft(draftFromServer(server));
    setFormMode("edit");
    setServerError(null);
  }

  function deleteServer(id: string) {
    void connection.disconnect(id);
    setState((current) => {
      const nextServers = current.servers.filter((server) => server.id !== id);
      return {
        ...current,
        servers: nextServers,
        selectedServerId:
          current.selectedServerId === id ? nextServers[0]?.id ?? null : current.selectedServerId,
      };
    });
    if (state.selectedServerId === id) {
      startCreateMode();
    }
  }

  function validateDraft(): string | null {
    const id = draft.id.trim() || slugifyName(draft.name);
    if (!id) {
      return "ID 또는 이름을 입력해 주세요.";
    }
    if (!draft.name.trim()) {
      return "서버 이름을 입력해 주세요.";
    }

    if (draft.transport === "streamable-http") {
      if (!draft.url.trim()) {
        return "Streamable HTTP는 URL이 필요합니다.";
      }
      if (!(draft.url.startsWith("http://") || draft.url.startsWith("https://"))) {
        return "URL은 http:// 또는 https://로 시작해야 합니다.";
      }
    } else if (draft.transport === "stdio") {
      if (!draft.command.trim()) {
        return "STDIO는 command가 필요합니다.";
      }
    }

    const existingById = state.servers.find((server) => server.id === id);
    const existingByName = state.servers.find(
      (server) => server.name.toLowerCase() === draft.name.trim().toLowerCase()
    );
    if (formMode === "create" && existingById) {
      return `이미 존재하는 ID입니다: ${id}`;
    }
    if (formMode === "create" && existingByName) {
      return `이미 존재하는 이름입니다: ${draft.name.trim()}`;
    }
    if (
      formMode === "edit" &&
      state.selectedServerId &&
      existingById &&
      existingById.id !== state.selectedServerId
    ) {
      return `다른 서버가 이미 해당 ID를 사용 중입니다: ${id}`;
    }
    if (
      formMode === "edit" &&
      state.selectedServerId &&
      existingByName &&
      existingByName.id !== state.selectedServerId
    ) {
      return `다른 서버가 이미 해당 이름을 사용 중입니다: ${draft.name.trim()}`;
    }

    return null;
  }

  function submitDraft() {
    const validationError = validateDraft();
    if (validationError) {
      setServerError(validationError);
      return;
    }

    const normalizedDraft: ServerDraft = {
      ...draft,
      id: draft.id.trim() || slugifyName(draft.name),
    };
    const candidate = createServerFromDraft(normalizedDraft);

    if (formMode === "create") {
      setState((current) => ({
        ...current,
        servers: [candidate, ...current.servers],
        selectedServerId: candidate.id,
      }));
    } else {
      setState((current) => ({
        ...current,
        servers: current.servers.map((server) =>
          server.id === current.selectedServerId
            ? { ...server, ...candidate, createdAt: server.createdAt, updatedAt: new Date().toISOString() }
            : server
        ),
        selectedServerId: candidate.id,
      }));
    }

    setDraft(normalizedDraft);
    setFormMode("edit");
    setServerError(null);
  }

  function appendLog(log: McpTestResultLog) {
    setState((current) => ({
      ...current,
      logs: [log, ...current.logs].slice(0, MAX_TEST_LOGS),
    }));
  }

  function handleSelectCatalogItem(kind: McpTestKind, target: string, schema: string) {
    setTestKind(kind);
    setTestTarget(target);
    if (kind === "resource") {
      setTestPayloadText("");
    } else if (schema) {
      setTestPayloadText(schema);
    }
  }

  async function runTest() {
    if (!selectedServer || !isSelectedConnected || isRunningTest) {
      return;
    }
    const target = testTarget.trim();
    if (!target) {
      return;
    }

    let args: Record<string, unknown> | undefined;
    const trimmedPayload = testPayloadText.trim();
    if (testKind !== "resource" && trimmedPayload) {
      try {
        const parsed = JSON.parse(trimmedPayload);
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
          throw new Error("객체가 아닙니다.");
        }
        args = parsed as Record<string, unknown>;
      } catch {
        appendLog({
          id: crypto.randomUUID(),
          serverId: selectedServer.id,
          serverName: selectedServer.name,
          kind: testKind,
          target,
          requestText: trimmedPayload,
          errorText: "인자가 올바른 JSON 객체가 아닙니다.",
          latencyMs: 0,
          timestamp: new Date().toISOString(),
        });
        return;
      }
    }

    setIsRunningTest(true);
    try {
      const result = await connection.execute({
        id: selectedServer.id,
        kind: testKind,
        target,
        args,
      });

      appendLog({
        id: crypto.randomUUID(),
        serverId: selectedServer.id,
        serverName: selectedServer.name,
        kind: testKind,
        target,
        requestText: testKind === "resource" ? target : trimmedPayload,
        responseText: result.isError ? undefined : result.responseText,
        errorText: result.isError ? result.responseText || result.errorText : result.errorText,
        latencyMs: result.latencyMs,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      appendLog({
        id: crypto.randomUUID(),
        serverId: selectedServer.id,
        serverName: selectedServer.name,
        kind: testKind,
        target,
        requestText: testKind === "resource" ? target : trimmedPayload,
        errorText: error instanceof Error ? error.message : "실행에 실패했습니다.",
        latencyMs: 0,
        timestamp: new Date().toISOString(),
      });
    } finally {
      setIsRunningTest(false);
    }
  }

  function exportState() {
    const blob = createExportBlob(state);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `mcp-inspector-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  function backupCurrentState() {
    const blob = createExportBlob(state);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `mcp-inspector-backup-${Date.now()}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  async function importStateFromFile(file: File) {
    setImportError(null);
    try {
      const text = await file.text();
      const payload = parseImportPayload(JSON.parse(text));
      if (backupBeforeImport) {
        backupCurrentState();
      }
      setState({
        version: 1,
        selectedServerId: payload.selectedServerId,
        servers: payload.servers,
        logs: payload.logs ?? [],
      });
      if (payload.selectedServerId) {
        const selected = payload.servers.find((server) => server.id === payload.selectedServerId);
        if (selected) {
          setDraft(draftFromServer(selected));
          setFormMode("edit");
          return;
        }
      }
      startCreateMode();
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "가져오기 중 오류가 발생했습니다.");
    }
  }

  if (!isHydrated) {
    return <div className="h-screen w-full bg-background" />;
  }

  return (
    <div className="flex min-h-screen w-full flex-col gap-4 bg-background px-4 py-5 text-foreground sm:px-6">
      <Card className="py-0">
        <CardHeader className="border-b pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm">MCP Inspector</CardTitle>
              <CardDescription className="text-xs">
                Streamable HTTP / STDIO 서버에 실제 연결하여 Tool/Prompt/Resource를 테스트합니다.
                설정은 Supabase에 저장됩니다.
              </CardDescription>
              {storageError ? (
                <p className="mt-1 text-xs text-destructive" role="alert">
                  Storage error: {storageError}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/">
                <Button type="button" variant="outline" size="sm">
                  Chat
                </Button>
              </Link>
              <label className="flex items-center gap-1 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={backupBeforeImport}
                  onChange={(event) => setBackupBeforeImport(event.target.checked)}
                />
                import 전 백업
              </label>
              <Button variant="outline" onClick={exportState}>
                내보내기
              </Button>
              <Button variant="outline" onClick={() => importInputRef.current?.click()}>
                불러오기
              </Button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    void importStateFromFile(file);
                  }
                  event.currentTarget.value = "";
                }}
              />
            </div>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            보안 주의: STDIO command와 headers/env의 토큰 등 민감정보는 브라우저 localStorage에
            저장됩니다. 공용 PC 사용 시 주의하세요.
          </p>
          {importError ? <p className="text-xs text-destructive">{importError}</p> : null}
          {connection.actionError ? (
            <p className="text-xs text-destructive">{connection.actionError}</p>
          ) : null}
        </CardHeader>
        <CardContent className="py-3">
          <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)_minmax(0,1fr)]">
            <ServerListPanel
              servers={state.servers}
              selectedServerId={state.selectedServerId}
              busyServerId={connection.busyServerId}
              getStatus={(id) => connection.getStatus(id).status}
              onSelectServer={selectServer}
              onDeleteServer={deleteServer}
              onConnect={(server) => void connection.connect(server)}
              onDisconnect={(id) => void connection.disconnect(id)}
              onCreateServer={startCreateMode}
            />
            <ServerEditorPanel
              draft={draft}
              formMode={formMode}
              errorMessage={serverError}
              onDraftChange={setDraftField}
              onResetDraft={startCreateMode}
              onSubmitDraft={submitDraft}
            />
            <div className="grid min-w-0 gap-4">
              <CatalogPanel
                catalog={catalog}
                isConnected={isSelectedConnected}
                isLoading={isCatalogLoading}
                activeTab={activeCatalogTab}
                onChangeTab={setActiveCatalogTab}
                onRefresh={() => {
                  if (selectedServer) {
                    void connection.refreshCatalog(selectedServer.id);
                  }
                }}
                onSelectItem={handleSelectCatalogItem}
              />
              <TestPanel
                isConnected={isSelectedConnected}
                testKind={testKind}
                target={testTarget}
                payloadText={testPayloadText}
                isRunning={isRunningTest}
                logs={state.logs}
                onChangeTestKind={setTestKind}
                onChangeTarget={setTestTarget}
                onChangePayloadText={setTestPayloadText}
                onRun={runTest}
                onClearLogs={() => setState((current) => ({ ...current, logs: [] }))}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
