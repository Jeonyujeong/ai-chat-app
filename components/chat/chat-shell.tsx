"use client";

import { useEffect, useRef, useState } from "react";

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { getEnabledMcpServersForChat } from "./get-enabled-mcp-servers";
import { ChatHistorySidebar } from "./chat-history-sidebar";
import { ChatInput } from "./chat-input";
import {
  loadPersistedState,
  savePersistedState,
  type PersistedChatState,
} from "./chat-session-storage";
import { MessageList } from "./message-list";
import {
  type ChatMessage,
  type ChatSession,
  createMessage,
  createSession,
  deriveSessionTitle,
  sortSessionsByUpdatedAt,
  trimSessions,
} from "./mock-chat";

function updateSessionMessages(
  session: ChatSession,
  messages: ChatMessage[]
): ChatSession {
  return {
    ...session,
    messages,
    title: deriveSessionTitle(messages),
    updatedAt: new Date().toISOString(),
  };
}

export function ChatShell() {
  const [chatState, setChatState] = useState<PersistedChatState>({
    sessions: [],
    activeSessionId: "",
  });
  const [draft, setDraft] = useState("");
  const [isResponding, setIsResponding] = useState(false);
  const [isStorageReady, setIsStorageReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const { sessions, activeSessionId } = chatState;
  const activeSession =
    sessions.find((session) => session.id === activeSessionId) ?? sessions[0];
  const messages = activeSession?.messages ?? [];
  const lastMessageId = messages.at(-1)?.id;

  useEffect(() => {
    let cancelled = false;

    loadPersistedState()
      .then((state) => {
        if (!cancelled) {
          setChatState(state);
          setIsStorageReady(true);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          const message =
            error instanceof Error ? error.message : "Failed to load chat history from Supabase.";
          setStorageError(message);
          setIsStorageReady(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isStorageReady || !activeSessionId) {
      return;
    }

    savePersistedState(sessions, activeSessionId).catch((error) => {
      const message =
        error instanceof Error ? error.message : "Failed to save chat history to Supabase.";
      setStorageError(message);
    });
  }, [sessions, activeSessionId, isStorageReady]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [lastMessageId, isResponding, activeSessionId]);

  function setSessions(updater: ChatSession[] | ((current: ChatSession[]) => ChatSession[])) {
    setChatState((current) => {
      const nextSessions =
        typeof updater === "function" ? updater(current.sessions) : updater;

      return {
        ...current,
        sessions: nextSessions,
      };
    });
  }

  function setActiveSessionId(sessionId: string) {
    setChatState((current) => ({
      ...current,
      activeSessionId: sessionId,
    }));
  }

  function handleSelectSession(sessionId: string) {
    setActiveSessionId(sessionId);
    setDraft("");
  }

  function handleNewChat() {
    const newSession = createSession();

    setSessions((current) => trimSessions([newSession, ...current]));
    setActiveSessionId(newSession.id);
    setDraft("");
  }

  function handleDeleteSession(sessionId: string) {
    setSessions((current) => {
      const remainingSessions = current.filter((session) => session.id !== sessionId);

      if (remainingSessions.length === 0) {
        const fallbackSession = createSession();
        setActiveSessionId(fallbackSession.id);
        return [fallbackSession];
      }

      if (sessionId === activeSessionId) {
        const nextActiveSession = sortSessionsByUpdatedAt(remainingSessions)[0];
        setActiveSessionId(nextActiveSession.id);
      }

      return remainingSessions;
    });
    setDraft("");
  }

  function patchActiveSessionMessages(nextMessages: ChatMessage[]) {
    setSessions((current) =>
      sortSessionsByUpdatedAt(
        current.map((session) =>
          session.id === activeSessionId
            ? updateSessionMessages(session, nextMessages)
            : session
        )
      )
    );
  }

  async function submitMessage() {
    const trimmed = draft.trim();

    if (!trimmed || isResponding || !activeSession) {
      return;
    }

    const userMessage = createMessage("user", trimmed);
    const nextMessages = [...activeSession.messages, userMessage];

    patchActiveSessionMessages(nextMessages);
    setDraft("");
    setIsResponding(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: nextMessages.map((message) => ({
            role: message.role,
            text: message.text,
          })),
          mcpServers: await getEnabledMcpServersForChat(),
        }),
      });

      if (!response.ok) {
        const errorPayload = (await response.json().catch(() => null)) as
          | { code?: string; message?: string; retryAfterSeconds?: number }
          | null;
        const isRateLimited = response.status === 429 || errorPayload?.code === "RATE_LIMITED";

        if (isRateLimited) {
          const retryAfterSeconds =
            typeof errorPayload?.retryAfterSeconds === "number"
              ? errorPayload.retryAfterSeconds
              : undefined;
          const retryLabel = retryAfterSeconds
            ? `약 ${retryAfterSeconds}초 후 다시 시도해 주세요.`
            : "잠시 후 다시 시도해 주세요.";
          throw new Error(`요청 한도를 초과했습니다. ${retryLabel}`);
        }

        throw new Error(errorPayload?.message || "Failed to fetch chat response.");
      }

      const data = (await response.json()) as { text?: string };
      const assistantText = data.text?.trim() || "No response generated.";
      const assistantMessage = createMessage("assistant", assistantText);
      patchActiveSessionMessages([...nextMessages, assistantMessage]);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unexpected error while generating a response.";
      const assistantMessage = createMessage("assistant", `Error: ${message}`);

      patchActiveSessionMessages([...nextMessages, assistantMessage]);
    } finally {
      setIsResponding(false);
    }
  }

  if (!isStorageReady) {
    return <div className="h-screen w-full bg-background" />;
  }

  return (
    <div className="flex h-screen w-full bg-background text-foreground">
      <ChatHistorySidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        onNewChat={handleNewChat}
        onDeleteSession={handleDeleteSession}
      />

      <div className="mx-auto flex min-w-0 flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
        <Card className="shrink-0 py-0">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-sm">AI Chat UI Mock</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Gemini API connected with server-side route. Chat history is stored in Supabase.
            </CardDescription>
            {storageError ? (
              <p className="text-xs text-destructive" role="alert">
                Storage error: {storageError}
              </p>
            ) : null}
          </CardHeader>
        </Card>

        <div className="min-h-0 flex-1">
          <MessageList messages={messages} isResponding={isResponding} />
          <div ref={endRef} />
        </div>

        <div className="shrink-0">
          <ChatInput
            value={draft}
            onValueChange={setDraft}
            onSubmit={submitMessage}
            disabled={isResponding}
          />
        </div>
      </div>
    </div>
  );
}
