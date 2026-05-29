"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type {
  McpCatalogResult,
  McpConnectionSnapshot,
  McpExecuteKind,
  McpExecuteResult,
} from "@/lib/mcp/types";

import {
  connectServer,
  disconnectServer,
  executeTarget,
  fetchCatalog,
} from "./mcp-client";
import type { McpServerConfig } from "./types";

const DISCONNECTED: Omit<McpConnectionSnapshot, "id"> = {
  status: "disconnected",
  serverInfo: null,
  capabilities: null,
  instructions: null,
  error: null,
  connectedAt: null,
};

export function useMcpConnection() {
  const [statuses, setStatuses] = useState<Record<string, McpConnectionSnapshot>>({});
  const [catalogs, setCatalogs] = useState<Record<string, McpCatalogResult>>({});
  const [busyServerId, setBusyServerId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const statusesRef = useRef<Record<string, McpConnectionSnapshot>>({});
  const inFlightConnectIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    statusesRef.current = statuses;
  }, [statuses]);

  const getStatus = useCallback(
    (id: string): McpConnectionSnapshot => statuses[id] ?? { id, ...DISCONNECTED },
    [statuses]
  );

  const refreshCatalog = useCallback(async (id: string) => {
    try {
      const catalog = await fetchCatalog(id);
      setCatalogs((current) => ({ ...current, [id]: catalog }));
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "카탈로그 조회에 실패했습니다.");
    }
  }, []);

  const connect = useCallback(
    async (server: McpServerConfig) => {
      const currentStatus = statusesRef.current[server.id]?.status;
      if (
        currentStatus === "connected" ||
        currentStatus === "connecting" ||
        inFlightConnectIdsRef.current.has(server.id)
      ) {
        return;
      }

      inFlightConnectIdsRef.current.add(server.id);
      setBusyServerId(server.id);
      setActionError(null);
      setStatuses((current) => ({
        ...current,
        [server.id]: { id: server.id, ...DISCONNECTED, status: "connecting" },
      }));

      try {
        const snapshot = await connectServer(server);
        setStatuses((current) => ({ ...current, [server.id]: snapshot }));

        if (snapshot.status === "connected") {
          await refreshCatalog(server.id);
        } else if (snapshot.error) {
          setActionError(snapshot.error);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "연결에 실패했습니다.";
        setActionError(message);
        setStatuses((current) => ({
          ...current,
          [server.id]: { id: server.id, ...DISCONNECTED, status: "error", error: message },
        }));
      } finally {
        inFlightConnectIdsRef.current.delete(server.id);
        setBusyServerId((current) => (current === server.id ? null : current));
      }
    },
    [refreshCatalog]
  );

  const disconnect = useCallback(async (id: string) => {
    setBusyServerId(id);
    setActionError(null);
    try {
      const snapshot = await disconnectServer(id);
      setStatuses((current) => ({ ...current, [id]: snapshot }));
      setCatalogs((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "연결 종료에 실패했습니다.");
    } finally {
      setBusyServerId(null);
    }
  }, []);

  const execute = useCallback(
    async (input: {
      id: string;
      kind: McpExecuteKind;
      target: string;
      args?: Record<string, unknown>;
    }): Promise<McpExecuteResult> => {
      return executeTarget(input);
    },
    []
  );

  return {
    statuses,
    catalogs,
    busyServerId,
    actionError,
    getStatus,
    connect,
    disconnect,
    refreshCatalog,
    execute,
    setActionError,
  };
}
