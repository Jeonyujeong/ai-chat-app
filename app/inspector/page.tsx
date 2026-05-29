import { McpInspectorShell } from "@/components/mcp-inspector/mcp-inspector-shell";

export default function InspectorPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <McpInspectorShell />
    </main>
  );
}
