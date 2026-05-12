import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { History, MessageSquare, Code2, BarChart2, ChevronDown, ChevronUp } from "lucide-react";
import EChartWrapper from "@/components/EChartWrapper";
import { Streamdown } from "streamdown";

export default function HistoryPage() {
  const { isAuthenticated } = useAuth();
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const { data: sessions } = trpc.analysis.listSessions.useQuery(undefined, { enabled: isAuthenticated });

  return (
    <DashboardLayout currentPage="history">
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-3">
          <History className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-foreground">历史记录</h1>
            <p className="text-sm text-muted-foreground">查看和重放历史分析会话</p>
          </div>
        </div>

        <div className="space-y-3">
          {sessions?.map((session) => (
            <Card key={session.id} className="chart-card">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm font-medium">
                      会话 #{session.id}
                    </CardTitle>
                    <Badge variant="outline" className="text-xs">
                      {new Date(session.createdAt).toLocaleString()}
                    </Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setExpandedId(expandedId === session.id ? null : session.id)}
                  >
                    {expandedId === session.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </Button>
                </div>
              </CardHeader>
              {expandedId === session.id && session.analyses && (
                <CardContent className="pt-0 space-y-4">
                  {session.analyses.map((analysis) => (
                    <div key={analysis.id} className="border border-border/50 rounded-lg p-4 space-y-3">
                      <div className="flex items-start gap-2">
                        <Badge variant="secondary" className="text-xs mt-0.5">问题</Badge>
                        <p className="text-sm text-foreground">{analysis.question}</p>
                      </div>
                      {analysis.sqlQuery && (
                        <div>
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <Code2 className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="text-xs text-muted-foreground">SQL</span>
                          </div>
                          <pre className="text-xs font-mono text-green-400 bg-black/30 rounded p-2 overflow-x-auto">
                            {analysis.sqlQuery}
                          </pre>
                        </div>
                      )}
                      {analysis.echartsOption && (
                        <div>
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <BarChart2 className="h-3.5 w-3.5 text-primary" />
                            <span className="text-xs text-primary">图表</span>
                          </div>
                          <EChartWrapper option={analysis.echartsOption} height={240} />
                        </div>
                      )}
                      {analysis.narrativeText && (
                        <div className="text-xs text-muted-foreground prose prose-sm prose-invert max-w-none">
                          <Streamdown>{analysis.narrativeText}</Streamdown>
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              )}
            </Card>
          ))}
          {(!sessions || sessions.length === 0) && (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <History className="h-12 w-12 mb-4 opacity-30" />
              <p className="text-sm">暂无历史记录</p>
              <p className="text-xs mt-1">前往智能分析页面开始第一次分析</p>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
