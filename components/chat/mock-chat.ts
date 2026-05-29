export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  text: string;
  createdAt: string;
};

export type ChatSession = {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
};

export const DEFAULT_SESSION_TITLE = "새 대화";
export const MAX_SESSIONS = 5;
export const SESSION_STORAGE_KEY = "ai-chat-app:sessions";
export const ACTIVE_SESSION_STORAGE_KEY = "ai-chat-app:active-session-id";

export function createWelcomeMessages(): ChatMessage[] {
  return [
    {
      id: `assistant-welcome-${Date.now()}`,
      role: "assistant",
      text: "안녕하세요! Gemini 기반 채팅입니다. 메시지를 보내면 API로 답변을 생성합니다.",
      createdAt: new Date().toISOString(),
    },
  ];
}

export const initialMessages: ChatMessage[] = createWelcomeMessages();

export function createMessage(role: ChatRole, text: string): ChatMessage {
  return {
    id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    role,
    text,
    createdAt: new Date().toISOString(),
  };
}

export function createSession(): ChatSession {
  const now = new Date().toISOString();

  return {
    id: `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: DEFAULT_SESSION_TITLE,
    messages: createWelcomeMessages(),
    updatedAt: now,
  };
}

export function deriveSessionTitle(messages: ChatMessage[]): string {
  const firstUserMessage = messages.find((message) => message.role === "user");

  if (!firstUserMessage) {
    return DEFAULT_SESSION_TITLE;
  }

  const trimmed = firstUserMessage.text.trim();

  if (!trimmed) {
    return DEFAULT_SESSION_TITLE;
  }

  return trimmed.length > 20 ? `${trimmed.slice(0, 20)}…` : trimmed;
}

export function sortSessionsByUpdatedAt(sessions: ChatSession[]): ChatSession[] {
  return [...sessions].sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
  );
}

export function trimSessions(
  sessions: ChatSession[],
  max: number = MAX_SESSIONS
): ChatSession[] {
  return sortSessionsByUpdatedAt(sessions).slice(0, max);
}
