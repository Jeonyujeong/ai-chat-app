"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import type { McpTransport } from "./types";
import type { ServerDraft } from "./server-list-panel";

type ServerEditorPanelProps = {
  draft: ServerDraft;
  formMode: "create" | "edit";
  errorMessage: string | null;
  onDraftChange: <K extends keyof ServerDraft>(field: K, value: ServerDraft[K]) => void;
  onResetDraft: () => void;
  onSubmitDraft: () => void;
};

const inputClassName =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

export function ServerEditorPanel(props: ServerEditorPanelProps) {
  const { draft, formMode, errorMessage, onDraftChange, onResetDraft, onSubmitDraft } = props;

  return (
    <Card className="min-h-0 py-0">
      <CardHeader className="border-b pb-3">
        <CardTitle className="text-sm">
          {formMode === "create" ? "신규 MCP 서버 추가" : "MCP 서버 수정"}
        </CardTitle>
        <CardDescription className="text-xs">
          왼쪽 목록에서 선택한 서버 정보가 표시되며 수정할 수 있습니다.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 py-3">
        <div className="grid gap-2">
          <div className="grid gap-1">
            <label className="text-xs text-muted-foreground">ID</label>
            <input
              className={inputClassName}
              value={draft.id}
              onChange={(event) => onDraftChange("id", event.target.value)}
              placeholder="my-mcp-server"
            />
          </div>
          <div className="grid gap-1">
            <label className="text-xs text-muted-foreground">이름</label>
            <input
              className={inputClassName}
              value={draft.name}
              onChange={(event) => onDraftChange("name", event.target.value)}
              placeholder="My MCP Server"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="grid gap-1">
              <label className="text-xs text-muted-foreground">Transport</label>
              <select
                className={inputClassName}
                value={draft.transport}
                onChange={(event) => onDraftChange("transport", event.target.value as McpTransport)}
              >
                <option value="streamable-http">streamable-http</option>
                <option value="stdio">stdio</option>
              </select>
            </div>
            <div className="grid gap-1">
              <label className="text-xs text-muted-foreground">활성화</label>
              <select
                className={inputClassName}
                value={draft.enabled ? "true" : "false"}
                onChange={(event) => onDraftChange("enabled", event.target.value === "true")}
              >
                <option value="true">enabled</option>
                <option value="false">disabled</option>
              </select>
            </div>
          </div>

          {draft.transport === "streamable-http" ? (
            <>
              <div className="grid gap-1">
                <label className="text-xs text-muted-foreground">URL</label>
                <input
                  className={inputClassName}
                  value={draft.url}
                  onChange={(event) => onDraftChange("url", event.target.value)}
                  placeholder="https://example.com/mcp"
                />
              </div>
              <div className="grid gap-1">
                <label className="text-xs text-muted-foreground">Headers (JSON, optional)</label>
                <input
                  className={inputClassName}
                  value={draft.headersText}
                  onChange={(event) => onDraftChange("headersText", event.target.value)}
                  placeholder='{"Authorization":"Bearer ..."}'
                />
              </div>
            </>
          ) : (
            <>
              <div className="grid gap-1">
                <label className="text-xs text-muted-foreground">Command</label>
                <input
                  className={inputClassName}
                  value={draft.command}
                  onChange={(event) => onDraftChange("command", event.target.value)}
                  placeholder="npx"
                />
              </div>
              <div className="grid gap-1">
                <label className="text-xs text-muted-foreground">Args (JSON 배열 또는 공백 구분)</label>
                <input
                  className={inputClassName}
                  value={draft.argsText}
                  onChange={(event) => onDraftChange("argsText", event.target.value)}
                  placeholder='["-y","@modelcontextprotocol/server-everything"]'
                />
              </div>
              <div className="grid gap-1">
                <label className="text-xs text-muted-foreground">Env (JSON, optional)</label>
                <input
                  className={inputClassName}
                  value={draft.envText}
                  onChange={(event) => onDraftChange("envText", event.target.value)}
                  placeholder='{"API_KEY":"..."}'
                />
              </div>
            </>
          )}

          <div className="grid gap-1">
            <label className="text-xs text-muted-foreground">설명</label>
            <textarea
              className="min-h-16 w-full rounded-md border border-input bg-background p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              value={draft.description}
              onChange={(event) => onDraftChange("description", event.target.value)}
              placeholder="서버 용도 설명"
            />
          </div>
        </div>

        {errorMessage ? <p className="text-xs text-destructive">{errorMessage}</p> : null}
        <div className="flex gap-2">
          <Button variant="outline" onClick={onResetDraft}>
            신규 입력으로 전환
          </Button>
          <Button onClick={onSubmitDraft}>{formMode === "create" ? "서버 추가" : "변경 저장"}</Button>
        </div>
      </CardContent>
    </Card>
  );
}
