import type { ChatMessage } from "./mock-chat";
import { Bot, User } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

import { FormattedDateTime } from "./formatted-date-time";

type MessageListProps = {
  messages: ChatMessage[];
  isResponding: boolean;
};

const bubbleClassName =
  "rounded-2xl border px-4 py-3 text-sm leading-6 shadow-sm";

function ChatAvatar({ isUser }: { isUser: boolean }) {
  return (
    <div
      aria-hidden
      className={cn(
        "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border",
        isUser
          ? "border-primary/20 bg-primary text-primary-foreground"
          : "border-border bg-muted text-foreground"
      )}
    >
      {isUser ? <User className="size-4" /> : <Bot className="size-4" />}
    </div>
  );
}

function MessageBubble({
  isUser,
  text,
}: {
  isUser: boolean;
  text: string;
}) {
  return (
    <div
      className={cn(
        bubbleClassName,
        isUser
          ? "border-primary/20 bg-primary text-primary-foreground"
          : "border-border bg-card text-foreground"
      )}
    >
      {isUser ? (
        <p className="whitespace-pre-wrap break-words">{text}</p>
      ) : (
        <div
          className={cn(
            "break-words text-foreground",
            "[&_a]:text-primary [&_a]:underline",
            "[&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0",
            "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5",
            "[&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5",
            "[&_li]:my-1",
            "[&_code]:rounded [&_code]:bg-foreground/10 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[13px]",
            "[&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-foreground [&_pre]:p-3 [&_pre]:text-background"
          )}
        >
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
        </div>
      )}
    </div>
  );
}

export function MessageList({ messages, isResponding }: MessageListProps) {
  return (
    <Card className="h-full min-h-0 py-0">
      <CardContent className="h-full min-h-0 p-0">
        <ScrollArea aria-label="Chat timeline" className="h-full">
          <section className="flex flex-col gap-4 p-4">
            {messages.map((message) => {
              const isUser = message.role === "user";

              return (
                <article
                  key={message.id}
                  className={cn(
                    "flex items-start gap-2.5",
                    isUser ? "flex-row-reverse" : "flex-row"
                  )}
                >
                  <ChatAvatar isUser={isUser} />

                  <div
                    className={cn(
                      "flex min-w-0 max-w-[75%] flex-col gap-1",
                      isUser ? "items-end" : "items-start"
                    )}
                  >
                    <MessageBubble isUser={isUser} text={message.text} />
                    <p className="px-1 text-[11px] text-muted-foreground">
                      <FormattedDateTime isoDate={message.createdAt} mode="time" />
                    </p>
                  </div>
                </article>
              );
            })}

            {isResponding ? (
              <article className="flex items-start gap-2.5">
                <ChatAvatar isUser={false} />
                <div className="flex min-w-0 max-w-[75%] flex-col gap-1">
                  <div
                    className={cn(
                      bubbleClassName,
                      "border-border bg-card text-muted-foreground"
                    )}
                  >
                    Gemini is typing...
                  </div>
                </div>
              </article>
            ) : null}
          </section>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
