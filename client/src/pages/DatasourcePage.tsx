import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Database, Plus, Trash2, RefreshCw, CheckCircle2, XCircle } from "lucide-react";

export default function DatasourcePage() {
  const { isAuthenticated } = useAuth();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [form, setForm] = useState({
    name: "", description: "", host: "127.0.0.1",
    port: 3306, database: "", username: "root", password: "",
  });

  const { data: datasources, refetch } = trpc.datasource.list.useQuery(undefined, { enabled: isAuthenticated });

  const createDs = trpc.datasource.create.useMutation({
    onSuccess: () => { toast.success("数据源创建成功"); refetch(); setShowCreateDialog(false); },
    onError: (err) => toast.error(`创建失败：${err.message}`),
  });

  const deleteDs = trpc.datasource.delete.useMutation({
    onSuccess: () => { toast.success("数据源已删除"); refetch(); },
  });

  const testDs = trpc.datasource.test.useMutation({
    onSuccess: (data) => {
      if (data.success) toast.success(data.message);
      else toast.error(data.message);
    },
  });

  const scanSchema = trpc.datasource.scanSchema.useMutation({
    onSuccess: (data) => toast.success(`扫描完成：${data.scannedTables} 张表，${data.scannedFields} 个字段`),
    onError: (err) => toast.error(`扫描失败：${err.message}`),
  });

  return (
    <DashboardLayout currentPage="datasource">
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Database className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-2xl font-bold text-foreground">数据源管理</h1>
              <p className="text-sm text-muted-foreground">配置和管理外部 MySQL 数据库连接</p>
            </div>
          </div>
          <Button onClick={() => setShowCreateDialog(true)} className="gap-2">
            <Plus className="h-4 w-4" />添加数据源
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {datasources?.map((ds) => (
            <Card key={ds.id} className="chart-card">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm font-medium">{ds.name}</CardTitle>
                  </div>
                  <Badge variant={ds.isActive ? "default" : "secondary"} className="text-xs">
                    {ds.isActive ? "活跃" : "停用"}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{ds.host}:{ds.port}/{ds.database}</p>
                <p className="text-xs text-muted-foreground">用户：{ds.username}</p>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="flex-1 gap-1 text-xs"
                    onClick={() => testDs.mutate({ id: ds.id })} disabled={testDs.isPending}>
                    {testDs.isPending ? <RefreshCw className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                    测试连接
                  </Button>
                  <Button variant="outline" size="sm" className="flex-1 gap-1 text-xs"
                    onClick={() => scanSchema.mutate({ datasourceId: ds.id })} disabled={scanSchema.isPending}>
                    {scanSchema.isPending ? <RefreshCw className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                    扫描结构
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => deleteDs.mutate({ id: ds.id })}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {(!datasources || datasources.length === 0) && (
            <div className="col-span-3 flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Database className="h-12 w-12 mb-4 opacity-30" />
              <p className="text-sm">暂无数据源</p>
              <p className="text-xs mt-1">点击"添加数据源"配置 MySQL 连接</p>
            </div>
          )}
        </div>
      </div>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>添加数据源</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="col-span-2 space-y-2">
              <Label>名称</Label>
              <Input placeholder="数据源名称" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Host</Label>
              <Input placeholder="127.0.0.1" value={form.host} onChange={(e) => setForm({ ...form, host: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Port</Label>
              <Input type="number" placeholder="3306" value={form.port} onChange={(e) => setForm({ ...form, port: parseInt(e.target.value) })} />
            </div>
            <div className="space-y-2">
              <Label>数据库名</Label>
              <Input placeholder="database_name" value={form.database} onChange={(e) => setForm({ ...form, database: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>用户名</Label>
              <Input placeholder="root" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
            </div>
            <div className="col-span-2 space-y-2">
              <Label>密码</Label>
              <Input type="password" placeholder="数据库密码" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>取消</Button>
            <Button onClick={() => createDs.mutate(form)} disabled={!form.name || !form.host || !form.database || createDs.isPending}>
              {createDs.isPending ? "创建中..." : "创建"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
