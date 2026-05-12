import { z } from "zod";
import { TRPCError } from "@trpc/server";
import mysql from "mysql2/promise";
import { COOKIE_NAME } from "../shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { invokeLLM } from "./_core/llm";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import {
  createAnalysisSession,
  createChart,
  createDashboard,
  createDatasource,
  deleteChart,
  deleteDashboard,
  deleteDatasource,
  getAllUsers,
  getAnalysisSessionById,
  getAnalysisSessionsByUserId,
  getChartsByDashboardId,
  getDashboardById,
  getDashboardsByUserId,
  getDatasourceById,
  getDatasourcesByUserId,
  getFieldsByDatasourceId,
  getPlatformStats,
  getTablesByDatasourceId,
  saveDashboardLayout,
  updateAnalysisSession,
  upsertFieldMetadata,
  upsertTableMetadata,
} from "./db";

// ─── 辅助函数 ─────────────────────────────────────────────────────────────────

async function getExternalMysqlConnection(datasourceId: number) {
  const ds = await getDatasourceById(datasourceId);
  if (!ds) throw new TRPCError({ code: "NOT_FOUND", message: "数据源不存在" });

  const conn = await mysql.createConnection({
    host: ds.host,
    port: ds.port,
    database: ds.database,
    user: ds.username,
    password: ds.password,
    connectTimeout: 10000,
  });
  return { conn, ds };
}

async function generateSQL(question: string, schemaContext: string): Promise<string> {
  const response = await invokeLLM({
    messages: [
      {
        role: "system",
        content: `你是一个专业的数据分析师，擅长将自然语言问题转换为 SQL 查询语句。
数据库表结构如下：
${schemaContext}

规则：
1. 只返回 SQL 语句，不要任何解释
2. SQL 语句必须是有效的 MySQL 语法
3. 不要使用 DROP、DELETE、UPDATE、INSERT 等修改数据的语句
4. 查询结果限制在 1000 行以内（使用 LIMIT）
5. 使用 AS 为列起别名，使用中文或英文均可`,
      },
      { role: "user", content: question },
    ],
  });
  const sql = (response.choices[0]?.message?.content as string) ?? "";
  return sql.replace(/```sql\n?/gi, "").replace(/```\n?/gi, "").trim();
}

async function generateEChartsOption(
  question: string,
  data: Record<string, unknown>[],
  columns: string[]
): Promise<{ option: unknown; chartType: string }> {
  const response = await invokeLLM({
    messages: [
      {
        role: "system",
        content: `你是一个数据可视化专家，根据数据和问题生成 ECharts 图表配置。
返回 JSON 格式：{"chartType": "line|bar|pie|scatter", "option": {...ECharts option...}}

图表配色方案（深色主题）：
- 主色：#38bdf8（蓝色）
- 辅色：#a78bfa（紫色）
- 第三色：#34d399（绿色）
- 第四色：#fbbf24（黄色）
- 背景透明，文字颜色：#94a3b8

规则：
1. 根据数据特征选择最合适的图表类型
2. 时序数据用折线图，分类对比用柱状图，占比用饼图，相关性用散点图
3. ECharts option 必须完整可用，包含 tooltip、legend、xAxis/yAxis 或 series
4. 数值格式化要合理（大数字用万/亿）
5. 只返回 JSON，不要任何解释`,
      },
      {
        role: "user",
        content: `问题：${question}\n列名：${columns.join(", ")}\n数据样本（前10行）：${JSON.stringify(data.slice(0, 10))}`,
      },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "echarts_config",
        strict: true,
        schema: {
          type: "object",
          properties: {
            chartType: { type: "string", description: "图表类型：line/bar/pie/scatter" },
            option: { type: "object", description: "ECharts option 配置对象", additionalProperties: true },
          },
          required: ["chartType", "option"],
          additionalProperties: false,
        },
      },
    },
  });

  const content = response.choices[0]?.message?.content as string;
  try {
    return JSON.parse(content);
  } catch {
    return { chartType: "bar", option: { series: [{ type: "bar", data: [] }] } };
  }
}

async function generateNarrative(question: string, data: Record<string, unknown>[], sql: string): Promise<string> {
  const response = await invokeLLM({
    messages: [
      {
        role: "system",
        content: `你是一个数据分析师，根据查询结果生成简洁的数据洞察报告。
格式要求：
- 使用 Markdown 格式
- 包含：核心发现、趋势分析、业务建议三个部分
- 每部分 1-2 句话，简洁精炼
- 使用**加粗**标注关键数字和结论`,
      },
      {
        role: "user",
        content: `分析问题：${question}\nSQL：${sql}\n数据（前20行）：${JSON.stringify(data.slice(0, 20))}`,
      },
    ],
  });
  return (response.choices[0]?.message?.content as string) ?? "";
}

// ─── 主路由 ───────────────────────────────────────────────────────────────────

export const appRouter = router({
  system: systemRouter,

  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ─── 数据源管理 ─────────────────────────────────────────────────────────────
  datasource: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return getDatasourcesByUserId(ctx.user.id);
    }),

    create: protectedProcedure
      .input(
        z.object({
          name: z.string().min(1),
          description: z.string().optional(),
          host: z.string().min(1),
          port: z.number().default(3306),
          database: z.string().min(1),
          username: z.string().min(1),
          password: z.string().min(1),
          isDefault: z.boolean().default(false),
        })
      )
      .mutation(async ({ ctx, input }) => {
        await createDatasource({ ...input, userId: ctx.user.id });
        return { success: true };
      }),

    test: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const { conn, ds } = await getExternalMysqlConnection(input.id);
        try {
          await conn.query("SELECT 1");
          await conn.end();
          return { success: true, message: `成功连接到 ${ds.host}:${ds.port}/${ds.database}` };
        } catch (err: unknown) {
          await conn.end().catch(() => {});
          const msg = err instanceof Error ? err.message : String(err);
          return { success: false, message: `连接失败: ${msg}` };
        }
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteDatasource(input.id);
        return { success: true };
      }),

    getTables: protectedProcedure
      .input(z.object({ datasourceId: z.number() }))
      .query(async ({ input }) => {
        return getTablesByDatasourceId(input.datasourceId);
      }),

    getFields: protectedProcedure
      .input(z.object({ datasourceId: z.number(), tableName: z.string().optional() }))
      .query(async ({ input }) => {
        return getFieldsByDatasourceId(input.datasourceId);
      }),

    scanSchema: protectedProcedure
      .input(z.object({ datasourceId: z.number() }))
      .mutation(async ({ input }) => {
        const { conn } = await getExternalMysqlConnection(input.datasourceId);
        let scannedTables = 0;
        let scannedFields = 0;

        try {
          const [tables] = await conn.query<mysql.RowDataPacket[]>(
            "SELECT TABLE_NAME, TABLE_COMMENT FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()"
          );

          for (const table of tables) {
            const tableName = table.TABLE_NAME as string;
            const tableComment = table.TABLE_COMMENT as string;

            const [countResult] = await conn.query<mysql.RowDataPacket[]>(
              `SELECT COUNT(*) as cnt FROM \`${tableName}\``
            );
            const rowCount = (countResult[0]?.cnt as number) ?? 0;

            const tableId = await upsertTableMetadata({
              datasourceId: input.datasourceId,
              tableName,
              tableComment,
              rowCount,
            });
            scannedTables++;

            const [columns] = await conn.query<mysql.RowDataPacket[]>(
              `SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_COMMENT 
               FROM information_schema.COLUMNS 
               WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
               ORDER BY ORDINAL_POSITION`,
              [tableName]
            );

            for (const col of columns) {
              await upsertFieldMetadata({
                tableMetadataId: tableId,
                datasourceId: input.datasourceId,
                tableName,
                fieldName: col.COLUMN_NAME as string,
                fieldType: col.DATA_TYPE as string,
                fieldComment: col.COLUMN_COMMENT as string,
                isNullable: col.IS_NULLABLE === "YES",
              });
              scannedFields++;
            }
          }
        } finally {
          await conn.end();
        }

        return { success: true, scannedTables, scannedFields };
      }),
  }),

  // ─── 仪表盘管理 ─────────────────────────────────────────────────────────────
  dashboard: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return getDashboardsByUserId(ctx.user.id);
    }),

    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const dashboard = await getDashboardById(input.id);
        if (!dashboard) throw new TRPCError({ code: "NOT_FOUND" });
        const chartList = await getChartsByDashboardId(input.id);
        return { ...dashboard, charts: chartList };
      }),

    create: protectedProcedure
      .input(z.object({ name: z.string().min(1), description: z.string().optional() }))
      .mutation(async ({ ctx, input }) => {
        return createDashboard({ ...input, userId: ctx.user.id });
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteDashboard(input.id);
        return { success: true };
      }),

    saveLayout: protectedProcedure
      .input(z.object({ id: z.number(), layoutConfig: z.unknown() }))
      .mutation(async ({ input }) => {
        await saveDashboardLayout(input.id, input.layoutConfig);
        return { success: true };
      }),
  }),

  // ─── 图表管理 ───────────────────────────────────────────────────────────────
  chart: router({
    create: protectedProcedure
      .input(
        z.object({
          dashboardId: z.number(),
          title: z.string().min(1),
          chartType: z.string(),
          echartsOption: z.unknown(),
          datasourceId: z.number().optional(),
          sqlQuery: z.string().optional(),
          narrativeSummary: z.string().optional(),
          gridW: z.number().default(6),
          gridH: z.number().default(4),
        })
      )
      .mutation(async ({ ctx, input }) => {
        // 贪心装箱算法：找到合适的位置
        const existingCharts = await getChartsByDashboardId(input.dashboardId);
        let gridX = 0;
        let gridY = 0;

        if (existingCharts.length > 0) {
          const maxY = Math.max(...existingCharts.map((c) => c.gridY + c.gridH));
          gridY = maxY;
        }

        return createChart({
          ...input,
          userId: ctx.user.id,
          echartsOption: input.echartsOption,
          gridX,
          gridY,
        });
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteChart(input.id);
        return { success: true };
      }),
  }),

  // ─── 智能分析 ───────────────────────────────────────────────────────────────
  analysis: router({
    listSessions: protectedProcedure.query(async ({ ctx }) => {
      return getAnalysisSessionsByUserId(ctx.user.id);
    }),

    getSession: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        return getAnalysisSessionById(input.id);
      }),

    createSession: protectedProcedure
      .input(z.object({ datasourceId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        return createAnalysisSession({
          userId: ctx.user.id,
          datasourceId: input.datasourceId,
          messages: [],
        });
      }),

    analyze: protectedProcedure
      .input(
        z.object({
          sessionId: z.number(),
          question: z.string().min(1),
          datasourceId: z.number(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        // 1. 获取数据源 Schema 上下文
        const tables = await getTablesByDatasourceId(input.datasourceId);
        const fields = await getFieldsByDatasourceId(input.datasourceId);

        const schemaContext = tables
          .map((t) => {
            const tableFields = fields.filter((f) => f.tableName === t.tableName);
            const fieldDesc = tableFields
              .map((f) => `  ${f.fieldName} ${f.fieldType}${f.fieldComment ? ` -- ${f.fieldComment}` : ""}`)
              .join("\n");
            return `表名：${t.tableName}${t.tableComment ? `（${t.tableComment}）` : ""}\n${fieldDesc}`;
          })
          .join("\n\n");

        // 2. 生成 SQL
        const sql = await generateSQL(input.question, schemaContext || "（暂无表结构信息，请先扫描数据源）");

        // 3. 执行 SQL
        let queryData: Record<string, unknown>[] = [];
        let columns: string[] = [];
        let queryError: string | null = null;

        try {
          const { conn } = await getExternalMysqlConnection(input.datasourceId);
          try {
            const [rows, fields] = await conn.query<mysql.RowDataPacket[]>(sql);
            queryData = rows as Record<string, unknown>[];
            columns = (fields as mysql.FieldPacket[]).map((f) => f.name);
          } finally {
            await conn.end();
          }
        } catch (err: unknown) {
          queryError = err instanceof Error ? err.message : String(err);
        }

        // 4. 生成图表配置
        let echartsOption: unknown = null;
        let chartType = "bar";
        if (queryData.length > 0) {
          const result = await generateEChartsOption(input.question, queryData, columns);
          echartsOption = result.option;
          chartType = result.chartType;
        }

        // 5. 生成叙事报告
        let narrativeText = "";
        if (queryData.length > 0) {
          narrativeText = await generateNarrative(input.question, queryData, sql);
        }

        // 6. 更新会话消息
        const session = await getAnalysisSessionById(input.sessionId);
        const messages = (session?.messages as unknown[]) ?? [];
        const newMessages = [
          ...messages,
          { role: "user", content: input.question, timestamp: Date.now() },
          {
            role: "assistant",
            content: queryError ? `查询失败：${queryError}` : `已分析 ${queryData.length} 条数据`,
            sqlQuery: sql,
            echartsOption,
            chartType,
            narrativeText,
            queryResult: queryData.slice(0, 100),
            timestamp: Date.now(),
          },
        ];

        await updateAnalysisSession(input.sessionId, {
          messages: newMessages,
          title: session?.title ?? input.question.slice(0, 50),
          updatedAt: new Date(),
        });

        return {
          message: queryError ? `查询失败：${queryError}` : `已分析 ${queryData.length} 条数据`,
          sql,
          data: queryData.slice(0, 100),
          columns,
          echartsOption,
          chartType,
          narrativeText,
          error: queryError,
        };
      }),
  }),

  // ─── 管理后台 ───────────────────────────────────────────────────────────────
  admin: router({
    listUsers: adminProcedure.query(async () => {
      return getAllUsers();
    }),

    getStats: adminProcedure.query(async () => {
      return getPlatformStats();
    }),
  }),
});

export type AppRouter = typeof appRouter;
