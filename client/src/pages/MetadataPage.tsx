import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Database, Table2, Hash } from "lucide-react";

export default function MetadataPage() {
  const { isAuthenticated } = useAuth();
  const [selectedDatasourceId, setSelectedDatasourceId] = useState<string>("");
  const [selectedTable, setSelectedTable] = useState<string>("");

  const { data: datasources } = trpc.datasource.list.useQuery(undefined, { enabled: isAuthenticated });
  const { data: tables } = trpc.datasource.getTables.useQuery(
    { datasourceId: parseInt(selectedDatasourceId) },
    { enabled: !!selectedDatasourceId }
  );
  const { data: fields } = trpc.datasource.getFields.useQuery(
    { datasourceId: parseInt(selectedDatasourceId), tableName: selectedTable },
    { enabled: !!selectedDatasourceId && !!selectedTable }
  );

  return (
    <DashboardLayout currentPage="metadata">
      <div className="p-6 space-y-6">
        <div className="flex items-center gap-3">
          <Table2 className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-foreground">元数据管理</h1>
            <p className="text-sm text-muted-foreground">浏览数据库表结构和字段语义索引</p>
          </div>
        </div>

        <div className="flex gap-3">
          <Select value={selectedDatasourceId} onValueChange={(v) => { setSelectedDatasourceId(v); setSelectedTable(""); }}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="选择数据源" />
            </SelectTrigger>
            <SelectContent>
              {datasources?.map((ds) => (
                <SelectItem key={ds.id} value={String(ds.id)}>{ds.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {tables && tables.length > 0 && (
            <Select value={selectedTable} onValueChange={setSelectedTable}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="选择数据表" />
              </SelectTrigger>
              <SelectContent>
                {tables.map((t) => (
                  <SelectItem key={t.tableName} value={t.tableName}>{t.tableName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {tables && !selectedTable && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {tables.map((t) => (
              <Card
                key={t.tableName}
                className="chart-card cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => setSelectedTable(t.tableName)}
              >
                <CardHeader className="pb-2 pt-3 px-4">
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm font-medium">{t.tableName}</CardTitle>
                  </div>
                  {t.tableComment && <p className="text-xs text-muted-foreground">{t.tableComment}</p>}
                </CardHeader>
                <CardContent className="pt-0 px-4 pb-3">
                  <Badge variant="secondary" className="text-xs">
                    <Hash className="h-3 w-3 mr-1" />{t.fieldCount} 字段
                  </Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {fields && selectedTable && (
          <Card className="chart-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Table2 className="h-4 w-4 text-primary" />
                {selectedTable} 字段列表
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>字段名</TableHead>
                    <TableHead>类型</TableHead>
                    <TableHead>可空</TableHead>
                    <TableHead>注释</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((f) => (
                    <TableRow key={f.fieldName}>
                      <TableCell className="font-mono text-xs text-primary">{f.fieldName}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{f.fieldType}</TableCell>
                      <TableCell>
                        <Badge variant={f.isNullable ? "secondary" : "outline"} className="text-xs">
                          {f.isNullable ? "YES" : "NO"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{f.comment || "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {!selectedDatasourceId && (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Table2 className="h-12 w-12 mb-4 opacity-30" />
            <p className="text-sm">请先选择数据源</p>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
