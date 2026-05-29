"use client";

import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import type { McpConnectionStatus } from "@/lib/mcp/types";
import type { McpServerConfig, McpTransport } from "./types";

export type ServerDraft = {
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
};

type ServerListPanelProps = {
  servers: McpServerConfig[];
  selectedServerId: string | null;
  busyServerId: string | null;
  getStatus: (id: string) => McpConnectionStatus;
  onSelectServer: (id: string) => void;
  onDeleteServer: (id: string) => void;
  onConnect: (server: McpServerConfig) => void;
  onDisconnect: (id: string) => void;
  onCreateServer: () => void;
};

const statusLabel: Record<McpConnectionStatus, string> = {
  disconnected: "미연결",
  connecting: "연결 중",
  connected: "연결됨",
  error: "오류",
};

function statusClassName(status: McpConnectionStatus): string {
  if (status === "connected") return "text-emerald-600 dark:text-emerald-400";
  if (status === "connecting") return "text-amber-600 dark:text-amber-400";
  if (status === "error") return "text-destructive";
  return "text-muted-foreground";
}

export function ServerListPanel(props: ServerListPanelProps) {
  const {
    servers,
    selectedServerId,
    busyServerId,
    getStatus,
    onSelectServer,
    onDeleteServer,
    onConnect,
    onDisconnect,
    onCreateServer,
  } = props;

  return (
    <Card className="min-h-0 py-0">
      <CardHeader className="border-b pb-3">
        <CardTitle className="text-sm">MCP 서버</CardTitle>
        <CardDescription className="text-xs">등록된 MCP 서버 목록입니다.</CardDescription>
        <Button type="button" size="sm" className="mt-2 w-full" onClick={onCreateServer}>
          추가하기
        </Button>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 py-3">
        <ScrollArea className="h-[640px] rounded-md border">
          <div className="space-y-2 p-2">
            {servers.length === 0 ? (
              <p className="text-xs text-muted-foreground">등록된 MCP 서버가 없습니다.</p>
            ) : null}
            {servers.map((server) => {
              const status = getStatus(server.id);
              const isBusy = busyServerId === server.id;
              const isConnected = status === "connected";

              return (
                <div
                  key={server.id}
                  className={`rounded-md border p-2 ${
                    selectedServerId === server.id ? "border-primary" : "border-border"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      className="flex-1 text-left"
                      onClick={() => onSelectServer(server.id)}
                    >
                      <p className="text-sm font-medium">{server.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {server.transport} ·{" "}
                        <span className={statusClassName(status)}>{statusLabel[status]}</span>
                      </p>
                    </button>
                    <Button
                      size="xs"
                      variant="destructive"
                      onClick={() => onDeleteServer(server.id)}
                    >
                      삭제
                    </Button>
                  </div>
                  <div className="mt-2 flex gap-1">
                    {isConnected ? (
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => onDisconnect(server.id)}
                      >
                        {isBusy ? "처리 중..." : "연결 종료"}
                      </Button>
                    ) : (
                      <Button
                        size="xs"
                        disabled={isBusy}
                        onClick={() => onConnect(server)}
                      >
                        {isBusy ? "연결 중..." : "연결"}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
