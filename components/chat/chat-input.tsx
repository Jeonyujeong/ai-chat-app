import { FormEvent, KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

type ChatInputProps = {
  value: string;
  onValueChange: (value: string) => void;
  onSubmit: () => void;
  disabled: boolean;
};

export function ChatInput({
  value,
  onValueChange,
  onSubmit,
  disabled,
}: ChatInputProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      onSubmit();
    }
  }

  return (
    <Card className="py-0">
      <CardContent className="p-3">
        <form onSubmit={handleSubmit}>
          <label htmlFor="chat-input" className="sr-only">
            Message input
          </label>
          <Textarea
            id="chat-input"
            value={value}
            onChange={(event) => onValueChange(event.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder="Type your message..."
            aria-label="Type your message"
            className="min-h-24 resize-none"
          />

          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              연결된 MCP 서버의 도구를 활용해 답변합니다.
            </p>
            <Button
              type="submit"
              disabled={disabled || value.trim().length === 0}
              size="lg"
              className="rounded-full px-5"
            >
              {disabled ? "Responding..." : "Send"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
