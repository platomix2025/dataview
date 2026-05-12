import { useState, useRef, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import EChartWrapper from "@/components/EChartWrapper";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import {
  MessageSquare,
  Send,
  Sparkles,
  Database,
  BarChart2,
  Code2,
  BookOpen,
  Save,
  Plus,
} from "lucide-react";

interface AnalysisMessage {
  role: "user" | "assistant";
  content: string;
  sqlQuery?: string;
  echartsOption?: unknown;
  chartType?: string;
  narrativeText?: string;
  queryResult?: Record<string, unknown>[];
  timestamp: number;
}

export default function AnalysisPage() {
  const { isAuthenticated } = useAuth();
  const [selectedDatasourceId, setSelectedDatasourceId] = useState<string>("");
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [messages, setMessages] = useState<AnalysisMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveChartTitle, setSaveChartTitle] = useState("");
  const [saveToDashboardId, setSaveToDashboardId] = useState<string>("");
  const [pendingSaveMessage, setPendingSaveMessage] = useState<AnalysisMessage | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: datasources } = trpc.datasource.list.useQuery(undefined, { enabled: isAuthenticated });
  const { data: dashboards } = trpc.dashboard.list.useQuery(undefined, { enabled: isAuthenticated });

  const createSession = trpc.analysis.createSession.useMutation();
  const analyze = trpc.analysis.analyze.useMutation();
  const createChart = trpc.chart.create.useMutation({
    onSuccess: () => {
      toast.success("图表已保存到仪表盘");
      setShowSaveDialog(false);
      setSaveChartTitle("");
      setSaveToDashboardId("");
      setPendingSaveMessage(null);
    },
    onError: (err) => toast.error(`保存失败：${err.message}`),
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleStartSession = async () => {
    if (!selectedDatasourceId) return;
    try {
      const result = await createSession.mutateAsync({ datasourceId: parseInt(selectedDatasourceId) });
      const insertId = (result as { insertId?: number }).insertId;
      if (insertId) {
        setSessionId(insertId);
        setMessages([]);
        toast.success("分析会话已创建");
      }
    } catch (err: unknown) {
      toast.error(`创建会话失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim() || !sessionId || !selectedDatasourceId || isAnalyzing) return;

    const userMessage: AnalysisMessage = {
      role: "user",
      content: inputValue.trim(),
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    setIsAnalyzing(true);

    try {
      const result = await analyze.mutateAsync({
        sessionId,
        question: userMessage.content,
        datasourceId: parseInt(selectedDatasourceId),
      });

      const assistantMessage: AnalysisMessage = {
        role: "assistant",
        content: result.message,
        sqlQuery: result.sql,
        echartsOption: result.echartsOption,
        chartType: result.chartType,
        narrativeText: result.narrativeText,
        queryResult: result.data,
        timestamp: Date.now(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err: unknown) {
      toast.error(`分析失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveChart = (message: AnalysisMessage) => {
    if (!message.echartsOption) return;
    setPendingSaveMessage(message);
    setSaveChartTitle(message.content.slice(0, 50));
    setShowSaveDialog(true);
  };

  const confirmSaveChart = () => {
    if (!pendingSaveMessage || !saveToDashboardId || !saveChartTitle) return;
    createChart.mutate({
      dashboardId: parseInt(saveToDashboardId),
      title: saveChartTitle,
      chartType: pendingSaveMessage.chartType ?? "bar",
      echartsOption: pendingSaveMessage.echartsOption,
      datasourceId: selectedDatasourceId ? parseInt(selectedDatasourceId) : undefined,
      sqlQuery: pendingSaveMessage.sqlQuery,
      narrativeSummary: pendingSaveMessage.narrativeText,
      gridW: 6,
      gridH: 4,
    });
  };

  return (
    <DashboardLayout currentPage="analysis">
      <div className="flex flex-col h-full p-6 gap-4">
        {/* 页面标题 */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <MessageSquare className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-foreground">智能分析</h1>
            <p className="text-sm text-muted-foreground">用自然语言提问，AI 自动生成 SQL 并可视化结果</p>
          </div>
        </div>

        {/* 数据源选择 */}
        <Card className="flex-shrink-0">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <Database className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <Select value={selectedDatasourceId} onValueChange={setSelectedDatasourceId}>
                <SelectTrigger className="flex-1 max-w-xs">
                  <SelectValue placeholder="选择数据源" />
                </SelectTrigger>
                <SelectContent>
                  {datasources?.map((ds) => (
                    <SelectItem key={ds.id} value={String(ds.id)}>
                      {ds.name} ({ds.host}/{ds.database})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                onClick={handleStartSession}
                disabled={!selectedDatasourceId || createSession.isPending}
                className="gap-2"
              >
                <Plus className="h-4 w-4" />
                {sessionId ? "新建会话" : "开始分析"}
              </Button>
              {sessionId && (
                <Badge variant="outline" className="text-xs text-green-400 border-green-400/30">
                  会话 #{sessionId} 进行中
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        {/* 消息区域 */}
        <div className="flex-1 overflow-y-auto space-y-4 min-h-0">
          {messages.length === 0 && !sessionId && (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <Sparkles className="h-12 w-12 mb-4 opacity-30" />
              <p className="text-sm">选择数据源并开始分析会话</p>
              <p className="text-xs mt-1">支持自然语言提问，AI 自动生成 SQL 和图表</p>
            </div>
          )}

          {messages.length === 0 && sessionId && (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <MessageSquare className="h-12 w-12 mb-4 opacity-30" />
              <p className="text-sm">会话已就绪，请输入您的分析问题</p>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-lg">
                {["各省份销售额分布是怎样的？", "哪个商品类别销售额最高？", "近期销售趋势如何？", "门店数量最多的城市有哪些？"].map((q) => (
                  <button
                    key={q}
                    className="text-xs text-left px-3 py-2 rounded-lg border border-border hover:border-primary/50 hover:bg-primary/5 transition-colors"
                    onClick={() => setInputValue(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              {msg.role === "user" ? (
                <div className="max-w-2xl bg-primary/10 border border-primary/20 rounded-xl px-4 py-3">
                  <p className="text-sm text-foreground">{msg.content}</p>
                </div>
              ) : (
                <div className="max-w-4xl w-full space-y-3">
                  {/* 状态消息 */}
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary" />
                    <span className="text-sm text-muted-foreground">{msg.content}</span>
                  </div>

                  {/* SQL 查询 */}
                  {msg.sqlQuery && (
                    <Card className="border-border/50">
                      <CardHeader className="pb-2 pt-3 px-4">
                        <div className="flex items-center gap-2">
                          <Code2 className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-xs font-medium text-muted-foreground">生成的 SQL</span>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0 px-4 pb-3">
                        <pre className="text-xs font-mono text-green-400 bg-black/30 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap">
                          {msg.sqlQuery}
                        </pre>
                      </CardContent>
                    </Card>
                  )}

                  {/* ECharts 图表 */}
                  {msg.echartsOption && (
                    <Card className="chart-card">
                      <CardHeader className="pb-2 pt-3 px-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <BarChart2 className="h-3.5 w-3.5 text-primary" />
                            <span className="text-xs font-medium text-primary">可视化图表</span>
                            {msg.chartType && (
                              <Badge variant="secondary" className="text-xs">{msg.chartType}</Badge>
                            )}
                          </div>
                          {dashboards && dashboards.length > 0 && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="gap-1.5 text-xs h-7"
                              onClick={() => handleSaveChart(msg)}
                            >
                              <Save className="h-3 w-3" />
                              保存到仪表盘
                            </Button>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0 px-4 pb-4">
                        <EChartWrapper option={msg.echartsOption} height={320} />
                      </CardContent>
                    </Card>
                  )}

                  {/* 叙事报告 */}
                  {msg.narrativeText && (
                    <Card className="border-border/50">
                      <CardHeader className="pb-2 pt-3 px-4">
                        <div className="flex items-center gap-2">
                          <BookOpen className="h-3.5 w-3.5 text-accent" />
                          <span className="text-xs font-medium text-accent">数据洞察报告</span>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0 px-4 pb-4">
                        <div className="text-sm text-muted-foreground leading-relaxed prose prose-sm prose-invert max-w-none">
                          <Streamdown>{msg.narrativeText}</Streamdown>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* 数据预览 */}
                  {msg.queryResult && msg.queryResult.length > 0 && (
                    <Card className="border-border/50">
                      <CardHeader className="pb-2 pt-3 px-4">
                        <span className="text-xs font-medium text-muted-foreground">
                          数据预览（共 {msg.queryResult.length} 行）
                        </span>
                      </CardHeader>
                      <CardContent className="pt-0 px-4 pb-3">
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="border-b border-border">
                                {Object.keys(msg.queryResult[0]).map((col) => (
                                  <th key={col} className="text-left py-2 px-3 text-muted-foreground font-medium">
                                    {col}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {msg.queryResult.slice(0, 5).map((row, i) => (
                                <tr key={i} className="border-b border-border/50 hover:bg-muted/30">
                                  {Object.values(row).map((val, j) => (
                                    <td key={j} className="py-2 px-3 text-foreground/80">
                                      {String(val ?? "")}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {msg.queryResult.length > 5 && (
                            <p className="text-xs text-muted-foreground mt-2 text-center">
                              仅显示前 5 行，共 {msg.queryResult.length} 行
                            </p>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
            </div>
          ))}

          {isAnalyzing && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
              <span className="text-xs">AI 正在分析...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* 输入区域 */}
        <div className="flex-shrink-0">
          <div className="flex gap-2">
            <Input
              placeholder={sessionId ? "输入您的分析问题，例如：各省份销售额分布是怎样的？" : "请先选择数据源并开始会话"}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSendMessage()}
              disabled={!sessionId || isAnalyzing}
              className="flex-1"
            />
            <Button
              onClick={handleSendMessage}
              disabled={!sessionId || !inputValue.trim() || isAnalyzing}
              className="gap-2"
            >
              <Send className="h-4 w-4" />
              发送
            </Button>
          </div>
        </div>
      </div>

      {/* 保存图表对话框 */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>保存图表到仪表盘</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>图表标题</Label>
              <Input
                placeholder="输入图表标题"
                value={saveChartTitle}
                onChange={(e) => setSaveChartTitle(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>目标仪表盘</Label>
              <Select value={saveToDashboardId} onValueChange={setSaveToDashboardId}>
                <SelectTrigger>
                  <SelectValue placeholder="选择仪表盘" />
                </SelectTrigger>
                <SelectContent>
                  {dashboards?.map((db) => (
                    <SelectItem key={db.id} value={String(db.id)}>
                      {db.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSaveDialog(false)}>取消</Button>
            <Button
              onClick={confirmSaveChart}
              disabled={!saveChartTitle || !saveToDashboardId || createChart.isPending}
            >
              {createChart.isPending ? "保存中..." : "保存"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
