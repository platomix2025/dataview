import { useState } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import EChartWrapper from "@/components/EChartWrapper";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import {
  LayoutDashboard,
  Plus,
  Trash2,
  BarChart2,
  LineChart,
  PieChart,
  ScatterChart,
  Sparkles,
  RefreshCw,
} from "lucide-react";

// ─── 演示图表数据 ─────────────────────────────────────────────────────────────

const DEMO_CHARTS = [
  {
    id: "demo-1",
    title: "月度销售趋势",
    chartType: "line",
    gridW: 6,
    gridH: 5,
    narrativeSummary:
      "**核心发现**：销售额呈稳定上升趋势，Q4增长显著。\n\n**趋势分析**：环比增长率维持在8-12%区间，12月达到峰值。\n\n**业务建议**：加大Q1营销投入，延续增长势头。",
    echartsOption: {
      backgroundColor: "transparent",
      tooltip: { trigger: "axis" },
      legend: { data: ["销售额", "目标值"], textStyle: { color: "#94a3b8" } },
      grid: { left: "3%", right: "4%", bottom: "3%", containLabel: true },
      xAxis: {
        type: "category",
        data: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
        axisLine: { lineStyle: { color: "#334155" } },
        axisLabel: { color: "#64748b" },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#64748b", formatter: (v: number) => `${v / 10000}万` },
        splitLine: { lineStyle: { color: "#1e293b" } },
      },
      series: [
        {
          name: "销售额",
          type: "line",
          smooth: true,
          data: [62, 75, 88, 95, 102, 115, 108, 125, 138, 152, 168, 210],
          itemStyle: { color: "#38bdf8" },
          areaStyle: { color: { type: "linear", x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: "rgba(56,189,248,0.3)" }, { offset: 1, color: "rgba(56,189,248,0)" }] } },
        },
        {
          name: "目标值",
          type: "line",
          smooth: true,
          data: [70, 80, 90, 100, 110, 120, 115, 130, 140, 155, 170, 200],
          itemStyle: { color: "#a78bfa" },
          lineStyle: { type: "dashed" },
        },
      ],
    },
  },
  {
    id: "demo-2",
    title: "产品类别分布",
    chartType: "pie",
    gridW: 6,
    gridH: 5,
    narrativeSummary:
      "**核心发现**：电子产品占据最大市场份额（35%），服装类次之。\n\n**趋势分析**：数码配件增速最快，同比增长42%。\n\n**业务建议**：重点投入数码配件品类，扩大SKU数量。",
    echartsOption: {
      backgroundColor: "transparent",
      tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
      legend: { orient: "vertical", right: "5%", top: "center", textStyle: { color: "#94a3b8" } },
      series: [
        {
          type: "pie",
          radius: ["40%", "70%"],
          center: ["40%", "50%"],
          data: [
            { value: 35, name: "电子产品", itemStyle: { color: "#38bdf8" } },
            { value: 28, name: "服装", itemStyle: { color: "#a78bfa" } },
            { value: 20, name: "食品", itemStyle: { color: "#34d399" } },
            { value: 17, name: "家居", itemStyle: { color: "#fbbf24" } },
          ],
          label: { color: "#94a3b8" },
          emphasis: { itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: "rgba(0, 0, 0, 0.5)" } },
        },
      ],
    },
  },
  {
    id: "demo-3",
    title: "各地区销售对比",
    chartType: "bar",
    gridW: 6,
    gridH: 5,
    narrativeSummary:
      "**核心发现**：华东地区销售领先，占全国总量的38%。\n\n**趋势分析**：西北市场增速明显，同比提升25%。\n\n**业务建议**：重点开拓西北市场，潜力较大。",
    echartsOption: {
      backgroundColor: "transparent",
      tooltip: { trigger: "axis" },
      grid: { left: "3%", right: "4%", bottom: "3%", containLabel: true },
      xAxis: {
        type: "category",
        data: ["华东", "华南", "华北", "华中", "西南", "西北", "东北"],
        axisLine: { lineStyle: { color: "#334155" } },
        axisLabel: { color: "#64748b" },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#64748b", formatter: (v: number) => `${v / 10000}万` },
        splitLine: { lineStyle: { color: "#1e293b" } },
      },
      series: [
        {
          type: "bar",
          data: [9800, 7200, 6800, 5500, 4200, 3100, 2800],
          itemStyle: {
            color: { type: "linear", x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: "#38bdf8" }, { offset: 1, color: "#0ea5e9" }] },
            borderRadius: [4, 4, 0, 0],
          },
        },
      ],
    },
  },
  {
    id: "demo-4",
    title: "用户增长与留存",
    chartType: "line",
    gridW: 6,
    gridH: 5,
    narrativeSummary:
      "**核心发现**：新用户注册量持续增长，但次月留存率有所下滑。\n\n**趋势分析**：留存率从68%降至52%，需关注用户体验。\n\n**业务建议**：优化用户引导流程，提升首月体验。",
    echartsOption: {
      backgroundColor: "transparent",
      tooltip: { trigger: "axis" },
      legend: { data: ["新增用户", "留存率"], textStyle: { color: "#94a3b8" } },
      grid: { left: "3%", right: "8%", bottom: "3%", containLabel: true },
      xAxis: {
        type: "category",
        data: ["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8"],
        axisLine: { lineStyle: { color: "#334155" } },
        axisLabel: { color: "#64748b" },
      },
      yAxis: [
        {
          type: "value",
          name: "用户数",
          axisLabel: { color: "#64748b" },
          splitLine: { lineStyle: { color: "#1e293b" } },
        },
        {
          type: "value",
          name: "留存率",
          min: 0,
          max: 100,
          axisLabel: { color: "#64748b", formatter: "{value}%" },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "新增用户",
          type: "bar",
          data: [1200, 1800, 2400, 3100, 2800, 3500, 4200, 4800],
          itemStyle: { color: "#34d399", borderRadius: [3, 3, 0, 0] },
        },
        {
          name: "留存率",
          type: "line",
          yAxisIndex: 1,
          smooth: true,
          data: [68, 65, 62, 58, 55, 54, 53, 52],
          itemStyle: { color: "#fbbf24" },
          lineStyle: { width: 2 },
        },
      ],
    },
  },
];

const CHART_TYPE_ICONS: Record<string, React.ReactNode> = {
  line: <LineChart className="h-3.5 w-3.5" />,
  bar: <BarChart2 className="h-3.5 w-3.5" />,
  pie: <PieChart className="h-3.5 w-3.5" />,
  scatter: <ScatterChart className="h-3.5 w-3.5" />,
};

// ─── 主组件 ───────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const params = useParams<{ id?: string }>();
  const dashboardId = params.id ? parseInt(params.id) : null;
  const { isAuthenticated } = useAuth();

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newDashboardName, setNewDashboardName] = useState("");
  const [newDashboardDesc, setNewDashboardDesc] = useState("");
  const [selectedDashboardId, setSelectedDashboardId] = useState<number | null>(dashboardId);
  const [showDemo, setShowDemo] = useState(true);

  const { data: dashboards, refetch: refetchDashboards } = trpc.dashboard.list.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  const { data: activeDashboard } = trpc.dashboard.get.useQuery(
    { id: selectedDashboardId! },
    { enabled: !!selectedDashboardId }
  );

  const createDashboard = trpc.dashboard.create.useMutation({
    onSuccess: () => {
      toast.success("仪表盘创建成功");
      refetchDashboards();
      setShowCreateDialog(false);
      setNewDashboardName("");
      setNewDashboardDesc("");
    },
    onError: (err) => toast.error(`创建失败：${err.message}`),
  });

  const deleteDashboard = trpc.dashboard.delete.useMutation({
    onSuccess: () => {
      toast.success("仪表盘已删除");
      refetchDashboards();
      if (selectedDashboardId) setSelectedDashboardId(null);
    },
  });

  const deleteChart = trpc.chart.delete.useMutation({
    onSuccess: () => toast.success("图表已删除"),
  });

  return (
    <DashboardLayout currentPage="dashboard">
      <div className="p-6 space-y-6">
        {/* 页面标题 */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <LayoutDashboard className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-2xl font-bold text-foreground">仪表盘</h1>
              <p className="text-sm text-muted-foreground">管理和查看您的数据可视化仪表盘</p>
            </div>
          </div>
          {isAuthenticated && (
            <Button onClick={() => setShowCreateDialog(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              新建仪表盘
            </Button>
          )}
        </div>

        {/* 演示仪表盘 */}
        {showDemo && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium text-muted-foreground">演示仪表盘预览</span>
                <Badge variant="outline" className="text-xs">DEMO</Badge>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setShowDemo(false)} className="text-xs text-muted-foreground">
                隐藏演示
              </Button>
            </div>

            {/* 2×2 网格布局，每个图表占一半宽度 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {DEMO_CHARTS.map((chart) => (
                <Card key={chart.id} className="chart-card flex flex-col">
                  <CardHeader className="pb-2 flex-shrink-0">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-medium text-foreground">{chart.title}</CardTitle>
                      <Badge variant="secondary" className="gap-1 text-xs">
                        {CHART_TYPE_ICONS[chart.chartType]}
                        {chart.chartType}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="flex-1 flex flex-col gap-3 pt-0">
                    {/* 图表区域 - 固定高度 */}
                    <div className="w-full" style={{ height: 280 }}>
                      <EChartWrapper option={chart.echartsOption} height={280} />
                    </div>
                    {/* 叙事报告 - 独立区域，不挤压图表 */}
                    {chart.narrativeSummary && (
                      <div className="border-t border-border pt-3">
                        <div className="flex items-center gap-1.5 mb-2">
                          <Sparkles className="h-3.5 w-3.5 text-primary" />
                          <span className="text-xs font-medium text-primary">AI 洞察</span>
                        </div>
                        <div className="text-xs text-muted-foreground leading-relaxed prose prose-sm prose-invert max-w-none">
                          <Streamdown>{chart.narrativeSummary}</Streamdown>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* 用户仪表盘列表 */}
        {isAuthenticated && dashboards && dashboards.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-foreground">我的仪表盘</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {dashboards.map((db) => (
                <Card
                  key={db.id}
                  className={`chart-card cursor-pointer transition-all ${selectedDashboardId === db.id ? "border-primary/60" : ""}`}
                  onClick={() => setSelectedDashboardId(db.id === selectedDashboardId ? null : db.id)}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-medium">{db.name}</CardTitle>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteDashboard.mutate({ id: db.id });
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    {db.description && <p className="text-xs text-muted-foreground">{db.description}</p>}
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* 选中仪表盘的图表 */}
        {activeDashboard && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">{activeDashboard.name}</h2>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => setSelectedDashboardId(null)}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                收起
              </Button>
            </div>

            {activeDashboard.charts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                <BarChart2 className="h-12 w-12 mb-4 opacity-30" />
                <p className="text-sm">此仪表盘暂无图表</p>
                <p className="text-xs mt-1">前往智能分析页面生成图表后保存到此仪表盘</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {activeDashboard.charts.map((chart) => (
                  <Card key={chart.id} className="chart-card flex flex-col">
                    <CardHeader className="pb-2 flex-shrink-0">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-sm font-medium">{chart.title}</CardTitle>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="gap-1 text-xs">
                            {CHART_TYPE_ICONS[chart.chartType] ?? <BarChart2 className="h-3.5 w-3.5" />}
                            {chart.chartType}
                          </Badge>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            onClick={() => deleteChart.mutate({ id: chart.id })}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="flex-1 flex flex-col gap-3 pt-0">
                      <div className="w-full" style={{ height: 280 }}>
                        <EChartWrapper option={chart.echartsOption} height={280} />
                      </div>
                      {chart.narrativeSummary && (
                        <div className="border-t border-border pt-3">
                          <div className="flex items-center gap-1.5 mb-2">
                            <Sparkles className="h-3.5 w-3.5 text-primary" />
                            <span className="text-xs font-medium text-primary">AI 洞察</span>
                          </div>
                          <div className="text-xs text-muted-foreground leading-relaxed prose prose-sm prose-invert max-w-none">
                            <Streamdown>{chart.narrativeSummary}</Streamdown>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 新建仪表盘对话框 */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>新建仪表盘</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="name">名称</Label>
              <Input
                id="name"
                placeholder="输入仪表盘名称"
                value={newDashboardName}
                onChange={(e) => setNewDashboardName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="desc">描述（可选）</Label>
              <Input
                id="desc"
                placeholder="输入描述"
                value={newDashboardDesc}
                onChange={(e) => setNewDashboardDesc(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>取消</Button>
            <Button
              onClick={() => createDashboard.mutate({ name: newDashboardName, description: newDashboardDesc })}
              disabled={!newDashboardName.trim() || createDashboard.isPending}
            >
              {createDashboard.isPending ? "创建中..." : "创建"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
