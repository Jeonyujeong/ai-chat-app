import {
  ACTIVE_SESSION_STORAGE_KEY,
  SESSION_STORAGE_KEY,
  type ChatSession,
} from "@/components/chat/mock-chat";
import type { McpInspectorState } from "@/components/mcp-inspector/types";

const MCP_STORAGE_KEY = "ai-chat-app.mcp-inspector.state.v1";

export function readLegacyChatState(): {
  sessions: ChatSession[];
  activeSessionId: string | null;
} | null {
  if (typeof window === "undefined") {
    return null;
  }

  const rawSessions = window.localStorage.getItem(SESSION_STORAGE_KEY);
  if (!rawSessions) {
    return null;
  }

  try {
    const sessions = JSON.parse(rawSessions) as ChatSession[];
    if (!Array.isArray(sessions) || sessions.length === 0) {
      return null;
    }

    const activeSessionId = window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
    return { sessions, activeSessionId };
  } catch {
    return null;
  }
}

export function readLegacyMcpState(): McpInspectorState | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(MCP_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as McpInspectorState;
  } catch {
    return null;
  }
}

export function clearLegacyChatStorage(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(SESSION_STORAGE_KEY);
  window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
}

export function clearLegacyMcpStorage(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(MCP_STORAGE_KEY);
}
