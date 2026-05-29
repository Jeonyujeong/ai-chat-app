import { loadInspectorState } from "@/components/mcp-inspector/storage";
import type { McpServerInput } from "@/lib/mcp/types";

export async function getEnabledMcpServersForChat(): Promise<McpServerInput[]> {
  const state = await loadInspectorState();

  return state.servers
    .filter((server) => server.enabled)
    .map((server) => ({
      id: server.id,
      name: server.name,
      transport: server.transport,
      url: server.url,
      headersText: server.headersText,
      command: server.command,
      argsText: server.argsText,
      envText: server.envText,
    }));
}
