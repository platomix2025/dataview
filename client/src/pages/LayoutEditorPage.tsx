import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import EChartWrapper from "@/components/EChartWrapper";
import { LayoutDashboard, Save, Wand2, Minus, Plus } from "lucide-react";

interface ChartLayout {
  id: number;
  title: string;
  chartType: string;
  echartsOption: unknown;
  gridW: number;
  gridH: number;
  gridX: number;
  gridY: number;
}

export default function LayoutEditorPage() {
  const { isAuthenticated } = useAuth();
  const [selectedDashboardId, setSelectedDashboardId] = useState<string>("");
  const [layouts, setLayouts] = useState<ChartLayout[]>([]);

  const { data: dashboards } = trpc.dashboard.list.useQuery(undefined, { enabled: isAuthenticated });
  const { data: activeDashboard } = trpc.dashboard.get.useQuery(
    { id: parseInt(selectedDashboardId) },
    {
      enabled: !!selectedDashboardId,
      onSuccess: (data: { charts: ChartLayout[] }) => {
        setLayouts(data.charts.map((c: ChartLayout) => ({
          id: c.id,
          title: c.title,
          chartType: c.chartType,
          echartsOption: c.echartsOption,
          gridW: c.gridW ?? 6,
          gridH: c.gridH ?? 4,
          gridX: c.gridX ?? 0,
          gridY: c.gridY ?? 0,
        })));
      },
    }
  );

  const updateLayout = trpc.dashboard.updateLayout.useMutation({
    onSuccess: () => toast.success("布局已保存"),
    onError: (err) => toast.error(`保存失败：${err.message}`),
  });

  const autoLayout = () => {
    const COLS = 12;
    let x = 0, y = 0;
    const newLayouts = layouts.map((chart) => {
      const w = Math.min(chart.gridW, COLS);
      if (x + w > COLS) { x = 0; y += chart.gridH; }
      const positioned = { ...chart, gridX: x, gridY: y };
      x += w;
      return positioned;
    });
    setLayouts(newLayouts);
    toast.success("已应用自动布局");
  };

  const saveLayout = () => {
    if (!selectedDashboardId) return;
    updateLayout.mutate({
      dashboardId: parseInt(selectedDashboardId),
      layouts: layouts.map((l) => ({ id: l.id, gridW: l.gridW, gridH: l.gridH, gridX: l.gridX, gridY: l.gridY })),
    });
  };

  const updateChartSize = (id: number, field: "gridW" | "gridH", delta: number) => {
    setLayouts((prev) => prev.map((l) => l.id === id ? { ...l, [field]: Math.max(2, Math.min(12, l[field] + delta)) } : l));
  };

  return (
    <DashboardLayout currentPage="layout-editor">
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <LayoutDashboard className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-2xl font-bold text-foreground">布局编辑器</h1>
              <p className="text-sm text-muted-foreground">调整图表位置与尺寸，支持自动布局</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={autoLayout} className="gap-2" disabled={layouts.length === 0}>
              <Wand2 className="h-4 w-4" />自动布局
            </Button>
            <Button onClick={saveLayout} className="gap-2" disabled={!selectedDashboardId || updateLayout.isPending}>
              <Save className="h-4 w-4" />保存布局
            </Button>
          </div>
        </div>

        <Select value={selectedDashboardId} onValueChange={setSelectedDashboardId}>
          <SelectTrigger className="w-64">
            <SelectValue placeholder="选择仪表盘" />
          </SelectTrigger>
          <SelectContent>
            {dashboards?.map((db) => (
              <SelectItem key={db.id} value={String(db.id)}>{db.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {layouts.length === 0 && selectedDashboardId && (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <LayoutDashboard className="h-12 w-12 mb-4 opacity-30" />
            <p className="text-sm">此仪表盘暂无图表</p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {layouts.map((chart) => (
            <Card key={chart.id} className="chart-card">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-medium">{chart.title}</CardTitle>
                  <Badge variant="secondary" className="text-xs">{chart.chartType}</Badge>
                </div>
                <div className="flex items-center gap-4 mt-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">宽度</span>
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => updateChartSize(chart.id, "gridW", -1)}>
                      <Minus className="h-3 w-3" />
                    </Button>
                    <span className="text-xs font-mono w-4 text-center">{chart.gridW}</span>
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => updateChartSize(chart.id, "gridW", 1)}>
                      <Plus className="h-3 w-3" />
                    </Button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">高度</span>
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => updateChartSize(chart.id, "gridH", -1)}>
                      <Minus className="h-3 w-3" />
                    </Button>
                    <span className="text-xs font-mono w-4 text-center">{chart.gridH}</span>
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => updateChartSize(chart.id, "gridH", 1)}>
                      <Plus className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <EChartWrapper option={chart.echartsOption} height={200} />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
