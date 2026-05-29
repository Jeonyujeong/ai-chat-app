"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";

import type { McpCatalogResult, McpTestKind } from "./types";

type CatalogTab = "tools" | "prompts" | "resources";

type CatalogPanelProps = {
  catalog: McpCatalogResult | null;
  isConnected: boolean;
  isLoading: boolean;
  activeTab: CatalogTab;
  onChangeTab: (tab: CatalogTab) => void;
  onRefresh: () => void;
  onSelectItem: (kind: McpTestKind, target: string, schema: string) => void;
};

function prettySchema(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export function CatalogPanel(props: CatalogPanelProps) {
  const { catalog, isConnected, isLoading, activeTab, onChangeTab, onRefresh, onSelectItem } = props;

  return (
    <Card className="min-h-0 py-0">
      <CardHeader className="border-b pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm">Prompt / Resource / Tool</CardTitle>
          <Button size="xs" variant="outline" onClick={onRefresh} disabled={!isConnected || isLoading}>
            {isLoading ? "조회 중..." : "새로고침"}
          </Button>
        </div>
        <CardDescription className="text-xs">
          연결된 MCP 서버의 실제 카탈로그입니다. 항목을 클릭하면 테스트 폼에 채워집니다.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid min-h-0 flex-1 gap-3 py-3">
        <div className="flex gap-2">
          <Button
            size="sm"
            variant={activeTab === "tools" ? "default" : "outline"}
            onClick={() => onChangeTab("tools")}
          >
            Tools ({catalog?.tools.length ?? 0})
          </Button>
          <Button
            size="sm"
            variant={activeTab === "prompts" ? "default" : "outline"}
            onClick={() => onChangeTab("prompts")}
          >
            Prompts ({catalog?.prompts.length ?? 0})
          </Button>
          <Button
            size="sm"
            variant={activeTab === "resources" ? "default" : "outline"}
            onClick={() => onChangeTab("resources")}
          >
            Resources ({catalog?.resources.length ?? 0})
          </Button>
        </div>

        <ScrollArea className="h-[360px] rounded-md border">
          <div className="space-y-2 p-2">
            {!isConnected ? (
              <p className="text-xs text-muted-foreground">
                서버에 연결하면 카탈로그가 표시됩니다.
              </p>
            ) : null}

            {isConnected && activeTab === "tools"
              ? (catalog?.tools ?? []).map((tool) => (
                  <button
                    key={tool.name}
                    type="button"
                    className="block w-full rounded-md border p-2 text-left hover:border-primary"
                    onClick={() =>
                      onSelectItem("tool", tool.name, prettySchema(tool.inputSchema))
                    }
                  >
                    <p className="text-sm font-medium">{tool.title || tool.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{tool.description}</p>
                    <pre className="mt-2 overflow-x-auto rounded bg-muted p-2 text-xs">
                      {prettySchema(tool.inputSchema)}
                    </pre>
                  </button>
                ))
              : null}

            {isConnected && activeTab === "prompts"
              ? (catalog?.prompts ?? []).map((prompt) => (
                  <button
                    key={prompt.name}
                    type="button"
                    className="block w-full rounded-md border p-2 text-left hover:border-primary"
                    onClick={() =>
                      onSelectItem("prompt", prompt.name, prettySchema(prompt.arguments))
                    }
                  >
                    <p className="text-sm font-medium">{prompt.title || prompt.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{prompt.description}</p>
                    {prompt.arguments.length > 0 ? (
                      <pre className="mt-2 overflow-x-auto rounded bg-muted p-2 text-xs">
                        {prettySchema(prompt.arguments)}
                      </pre>
                    ) : null}
                  </button>
                ))
              : null}

            {isConnected && activeTab === "resources"
              ? (catalog?.resources ?? []).map((resource) => (
                  <button
                    key={resource.uri}
                    type="button"
                    className="block w-full rounded-md border p-2 text-left hover:border-primary"
                    onClick={() => onSelectItem("resource", resource.uri, "")}
                  >
                    <p className="text-sm font-medium">{resource.name || resource.uri}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {resource.uri}
                      {resource.mimeType ? ` · ${resource.mimeType}` : ""}
                    </p>
                    {resource.description ? (
                      <p className="mt-1 text-xs text-muted-foreground">{resource.description}</p>
                    ) : null}
                  </button>
                ))
              : null}

            {isConnected &&
            !isLoading &&
            catalog &&
            ((activeTab === "tools" && catalog.tools.length === 0) ||
              (activeTab === "prompts" && catalog.prompts.length === 0) ||
              (activeTab === "resources" && catalog.resources.length === 0)) ? (
              <p className="text-xs text-muted-foreground">조회된 항목이 없습니다.</p>
            ) : null}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
