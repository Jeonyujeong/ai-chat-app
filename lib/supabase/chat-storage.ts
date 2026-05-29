import {
  type ChatMessage,
  type ChatSession,
  createSession,
  trimSessions,
} from "@/components/chat/mock-chat";
import { getDeviceId } from "@/lib/device-id";
import { createClient } from "@/lib/supabase/client";
import {
  clearLegacyChatStorage,
  readLegacyChatState,
} from "@/lib/supabase/migrate-from-local-storage";

export type PersistedChatState = {
  sessions: ChatSession[];
  activeSessionId: string;
};

function createDefaultState(): PersistedChatState {
  const session = createSession();

  return {
    sessions: [session],
    activeSessionId: session.id,
  };
}

function mapSessionRow(
  row: { id: string; title: string; updated_at: string },
  messages: ChatMessage[]
): ChatSession {
  return {
    id: row.id,
    title: row.title,
    updatedAt: row.updated_at,
    messages,
  };
}

function mapMessageRow(row: {
  id: string;
  role: string;
  content: string;
  created_at: string;
}): ChatMessage {
  return {
    id: row.id,
    role: row.role as ChatMessage["role"],
    text: row.content,
    createdAt: row.created_at,
  };
}

async function importLegacyChatState(
  legacy: NonNullable<ReturnType<typeof readLegacyChatState>>
): Promise<PersistedChatState> {
  const deviceId = getDeviceId();
  const supabase = createClient();
  const sessions = trimSessions(legacy.sessions);
  const activeSessionId =
    legacy.activeSessionId && sessions.some((session) => session.id === legacy.activeSessionId)
      ? legacy.activeSessionId
      : sessions[0].id;

  const sessionRows = sessions.map((session) => ({
    id: session.id,
    device_id: deviceId,
    title: session.title,
    updated_at: session.updatedAt,
    created_at: session.updatedAt,
  }));

  const messageRows = sessions.flatMap((session) =>
    session.messages.map((message) => ({
      id: message.id,
      session_id: session.id,
      role: message.role,
      content: message.text,
      created_at: message.createdAt,
    }))
  );

  const { error: sessionError } = await supabase.from("chat_sessions").upsert(sessionRows);
  if (sessionError) {
    throw sessionError;
  }

  if (messageRows.length > 0) {
    const { error: messageError } = await supabase.from("chat_messages").upsert(messageRows);
    if (messageError) {
      throw messageError;
    }
  }

  const { error: prefError } = await supabase.from("device_preferences").upsert({
    device_id: deviceId,
    active_session_id: activeSessionId,
  });
  if (prefError) {
    throw prefError;
  }

  clearLegacyChatStorage();
  return { sessions, activeSessionId };
}

export async function loadPersistedState(): Promise<PersistedChatState> {
  if (typeof window === "undefined") {
    return createDefaultState();
  }

  const deviceId = getDeviceId();
  const supabase = createClient();

  const { data: sessionRows, error: sessionError } = await supabase
    .from("chat_sessions")
    .select("id, title, updated_at")
    .eq("device_id", deviceId)
    .order("updated_at", { ascending: false });

  if (sessionError) {
    throw sessionError;
  }

  if (!sessionRows || sessionRows.length === 0) {
    const legacy = readLegacyChatState();
    if (legacy) {
      return importLegacyChatState(legacy);
    }

    const defaultState = createDefaultState();
    await savePersistedState(defaultState.sessions, defaultState.activeSessionId);
    return defaultState;
  }

  const sessionIds = sessionRows.map((row) => row.id);
  const { data: messageRows, error: messageError } = await supabase
    .from("chat_messages")
    .select("id, session_id, role, content, created_at")
    .in("session_id", sessionIds)
    .order("created_at", { ascending: true });

  if (messageError) {
    throw messageError;
  }

  const messagesBySession = new Map<string, ChatMessage[]>();
  for (const row of messageRows ?? []) {
    const current = messagesBySession.get(row.session_id) ?? [];
    current.push(mapMessageRow(row));
    messagesBySession.set(row.session_id, current);
  }

  const sessions = trimSessions(
    sessionRows.map((row) => mapSessionRow(row, messagesBySession.get(row.id) ?? []))
  );

  const { data: preferences, error: prefError } = await supabase
    .from("device_preferences")
    .select("active_session_id")
    .eq("device_id", deviceId)
    .maybeSingle();

  if (prefError) {
    throw prefError;
  }

  const activeSessionId =
    preferences?.active_session_id &&
    sessions.some((session) => session.id === preferences.active_session_id)
      ? preferences.active_session_id
      : sessions[0].id;

  return { sessions, activeSessionId };
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let pendingSave: { sessions: ChatSession[]; activeSessionId: string } | null = null;

async function flushPersistedState(
  sessions: ChatSession[],
  activeSessionId: string
): Promise<void> {
  const deviceId = getDeviceId();
  const supabase = createClient();
  const trimmedSessions = trimSessions(sessions);
  const nextActiveSessionId = trimmedSessions.some((session) => session.id === activeSessionId)
    ? activeSessionId
    : trimmedSessions[0]?.id;

  if (!nextActiveSessionId) {
    return;
  }

  const sessionRows = trimmedSessions.map((session) => ({
    id: session.id,
    device_id: deviceId,
    title: session.title,
    updated_at: session.updatedAt,
  }));

  const messageRows = trimmedSessions.flatMap((session) =>
    session.messages.map((message) => ({
      id: message.id,
      session_id: session.id,
      role: message.role,
      content: message.text,
      created_at: message.createdAt,
    }))
  );

  const keepSessionIds = trimmedSessions.map((session) => session.id);

  const { data: existingSessions, error: existingError } = await supabase
    .from("chat_sessions")
    .select("id")
    .eq("device_id", deviceId);

  if (existingError) {
    throw existingError;
  }

  const deleteSessionIds =
    existingSessions?.filter((row) => !keepSessionIds.includes(row.id)).map((row) => row.id) ??
    [];

  if (deleteSessionIds.length > 0) {
    const { error: deleteError } = await supabase
      .from("chat_sessions")
      .delete()
      .in("id", deleteSessionIds);
    if (deleteError) {
      throw deleteError;
    }
  }

  const { error: sessionError } = await supabase.from("chat_sessions").upsert(sessionRows);
  if (sessionError) {
    throw sessionError;
  }

  if (messageRows.length > 0) {
    const { error: messageError } = await supabase.from("chat_messages").upsert(messageRows);
    if (messageError) {
      throw messageError;
    }
  }

  const { error: prefError } = await supabase.from("device_preferences").upsert({
    device_id: deviceId,
    active_session_id: nextActiveSessionId,
  });
  if (prefError) {
    throw prefError;
  }
}

export function savePersistedState(
  sessions: ChatSession[],
  activeSessionId: string
): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }

  pendingSave = { sessions, activeSessionId };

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

      flushPersistedState(payload.sessions, payload.activeSessionId).then(resolve).catch(reject);
    }, 300);
  });
}
