import { MessageSquarePlus, Trash2 } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

import { FormattedDateTime } from "./formatted-date-time";
import type { ChatSession } from "./mock-chat";

type ChatHistorySidebarProps = {
  sessions: ChatSession[];
  activeSessionId: string;
  onSelectSession: (sessionId: string) => void;
  onNewChat: () => void;
  onDeleteSession: (sessionId: string) => void;
};

export function ChatHistorySidebar({
  sessions,
  activeSessionId,
  onSelectSession,
  onNewChat,
  onDeleteSession,
}: ChatHistorySidebarProps) {
  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-border bg-card">
      <div className="border-b border-border p-4">
        <Link href="/inspector" className="mb-3 block">
          <Button type="button" variant="outline" size="sm" className="w-full">
            MCP Inspector
          </Button>
        </Link>
        <h2 className="text-sm font-semibold text-foreground">채팅 히스토리</h2>
        <p className="mt-1 text-xs text-muted-foreground">최대 5개 세션 저장</p>
        <Button
          type="button"
          className="mt-3 w-full justify-start gap-2"
          onClick={onNewChat}
        >
          <MessageSquarePlus />
          새 채팅
        </Button>
      </div>

      <ScrollArea aria-label="Chat history" className="min-h-0 flex-1">
        <ul className="flex flex-col gap-1 p-2">
          {sessions.map((session) => {
            const isActive = session.id === activeSessionId;

            return (
              <li key={session.id}>
                <div
                  className={cn(
                    "group flex items-start gap-1 rounded-lg border px-2 py-2 transition-colors",
                    isActive
                      ? "border-primary/30 bg-primary/10"
                      : "border-transparent hover:bg-muted/60"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSession(session.id)}
                    className="min-w-0 flex-1 text-left"
                    aria-current={isActive ? "true" : undefined}
                  >
                    <p className="truncate text-sm font-medium text-foreground">
                      {session.title}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      <FormattedDateTime isoDate={session.updatedAt} />
                    </p>
                  </button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`${session.title} 삭제`}
                    className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                    onClick={() => onDeleteSession(session.id)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </ScrollArea>
    </aside>
  );
}
