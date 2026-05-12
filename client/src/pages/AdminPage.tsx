import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Shield, Users, Database, LayoutDashboard, Activity } from "lucide-react";

export default function AdminPage() {
  const { isAuthenticated, user } = useAuth();
  const { data: stats } = trpc.admin.getStats.useQuery(undefined, { enabled: isAuthenticated && user?.role === "admin" });
  const { data: users } = trpc.admin.getAllUsers.useQuery(undefined, { enabled: isAuthenticated && user?.role === "admin" });

  if (user?.role !== "admin") {
    return (
      <DashboardLayout currentPage="admin">
        <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
          <Shield className="h-12 w-12 mb-4 opacity-30" />
          <p className="text-sm">权限不足，仅管理员可访问</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout currentPage="admin">
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-3">
          <Shield className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-foreground">管理后台</h1>
            <p className="text-sm text-muted-foreground">平台统计数据和用户管理</p>
          </div>
        </div>

        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "用户总数", value: stats.totalUsers, icon: <Users className="h-5 w-5" /> },
              { label: "数据源", value: stats.totalDatasources, icon: <Database className="h-5 w-5" /> },
              { label: "仪表盘", value: stats.totalDashboards, icon: <LayoutDashboard className="h-5 w-5" /> },
              { label: "分析会话", value: stats.totalSessions, icon: <Activity className="h-5 w-5" /> },
            ].map((item) => (
              <Card key={item.label} className="chart-card">
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground">{item.label}</p>
                      <p className="text-2xl font-bold text-foreground mt-1">{item.value}</p>
                    </div>
                    <div className="text-primary opacity-60">{item.icon}</div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {users && (
          <Card className="chart-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />用户列表
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>姓名</TableHead>
                    <TableHead>邮箱</TableHead>
                    <TableHead>角色</TableHead>
                    <TableHead>注册时间</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="text-xs font-mono">{u.id}</TableCell>
                      <TableCell className="text-sm">{u.name ?? "-"}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{u.email ?? "-"}</TableCell>
                      <TableCell>
                        <Badge variant={u.role === "admin" ? "default" : "secondary"} className="text-xs">
                          {u.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
