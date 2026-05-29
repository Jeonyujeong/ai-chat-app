import { ChatShell } from "@/components/chat/chat-shell";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col bg-background text-foreground">
      <ChatShell />
    </main>
  );
}
