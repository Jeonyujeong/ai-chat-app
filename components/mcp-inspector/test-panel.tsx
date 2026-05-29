"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";

import type { McpTestKind, McpTestResultLog } from "./types";

type TestPanelProps = {
  isConnected: boolean;
  testKind: McpTestKind;
  target: string;
  payloadText: string;
  isRunning: boolean;
  logs: McpTestResultLog[];
  onChangeTestKind: (kind: McpTestKind) => void;
  onChangeTarget: (target: string) => void;
  onChangePayloadText: (payload: string) => void;
  onRun: () => void;
  onClearLogs: () => void;
};

const inputClassName =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

export function TestPanel(props: TestPanelProps) {
  const {
    isConnected,
    testKind,
    target,
    payloadText,
    isRunning,
    logs,
    onChangeTestKind,
    onChangeTarget,
    onChangePayloadText,
    onRun,
    onClearLogs,
  } = props;

  const payloadLabel =
    testKind === "resource"
      ? "Resource는 인자 없이 URI로 조회합니다."
      : "인자(JSON 객체)";

  return (
    <Card className="min-h-0 py-0">
      <CardHeader className="border-b pb-3">
        <CardTitle className="text-sm">테스트 실행</CardTitle>
        <CardDescription className="text-xs">
          연결된 MCP 서버에 실제 요청을 보내고 응답을 확인합니다.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid min-h-0 flex-1 gap-3 py-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="grid gap-1">
            <label className="text-xs text-muted-foreground">종류</label>
            <select
              className={inputClassName}
              value={testKind}
              onChange={(event) => onChangeTestKind(event.target.value as McpTestKind)}
            >
              <option value="tool">tool</option>
              <option value="prompt">prompt</option>
              <option value="resource">resource</option>
            </select>
          </div>
          <div className="grid gap-1">
            <label className="text-xs text-muted-foreground">대상 이름/URI</label>
            <input
              className={inputClassName}
              value={target}
              onChange={(event) => onChangeTarget(event.target.value)}
              placeholder="예: search_knowledge"
            />
          </div>
        </div>
        <div className="grid gap-1">
          <label className="text-xs text-muted-foreground">{payloadLabel}</label>
          <textarea
            className="min-h-24 w-full rounded-md border border-input bg-background p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50"
            value={payloadText}
            onChange={(event) => onChangePayloadText(event.target.value)}
            placeholder='{"query":"hello"}'
            disabled={testKind === "resource"}
          />
        </div>
        <div className="flex gap-2">
          <Button disabled={!isConnected || isRunning} onClick={onRun}>
            {isRunning ? "실행 중..." : "테스트 실행"}
          </Button>
          <Button variant="outline" onClick={onClearLogs}>
            로그 비우기
          </Button>
        </div>

        <ScrollArea className="h-[260px] rounded-md border">
          <div className="space-y-2 p-2">
            {logs.length === 0 ? (
              <p className="text-xs text-muted-foreground">아직 테스트 로그가 없습니다.</p>
            ) : null}
            {logs.map((log) => (
              <div key={log.id} className="rounded-md border p-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium">
                    [{log.kind}] {log.target}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(log.timestamp).toLocaleString()} · {log.latencyMs}ms
                  </p>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{log.serverName}</p>
                <pre className="mt-2 overflow-x-auto rounded bg-muted p-2 text-xs">
                  request: {log.requestText || "(empty)"}
                </pre>
                <pre
                  className={`mt-2 overflow-x-auto rounded p-2 text-xs ${
                    log.errorText ? "bg-destructive/10 text-destructive" : "bg-muted"
                  }`}
                >
                  {log.errorText ? `error: ${log.errorText}` : `response: ${log.responseText ?? ""}`}
                </pre>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
