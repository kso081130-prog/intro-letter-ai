const SESSION_KEY = "intro-letter-ai:session-id";

export function getSessionId(): string {
  if (typeof window === "undefined") {
    throw new Error("getSessionId can only be called in the browser");
  }
  const existing = window.localStorage.getItem(SESSION_KEY);
  if (existing) return existing;
  const id = crypto.randomUUID();
  window.localStorage.setItem(SESSION_KEY, id);
  return id;
}
