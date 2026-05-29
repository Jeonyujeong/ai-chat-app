const DEVICE_ID_KEY = "ai-chat-app:device-id";

export function getDeviceId(): string {
  if (typeof window === "undefined") {
    return "server";
  }

  const existing = window.localStorage.getItem(DEVICE_ID_KEY);
  if (existing) {
    return existing;
  }

  const nextId = crypto.randomUUID();
  window.localStorage.setItem(DEVICE_ID_KEY, nextId);
  return nextId;
}
