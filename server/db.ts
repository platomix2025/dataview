import { and, count, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  analysisSessions,
  charts,
  dashboards,
  datasources,
  fieldMetadata,
  InsertAnalysisSession,
  InsertDatasource,
  InsertUser,
  tableMetadata,
  users,
} from "../drizzle/schema";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ─── 用户 ─────────────────────────────────────────────────────────────────────
export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required");
  const db = await getDb();
  if (!db) return;

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};

  const textFields = ["name", "email", "loginMethod"] as const;
  textFields.forEach((field) => {
    const value = user[field];
    if (value !== undefined) {
      values[field] = value ?? null;
      updateSet[field] = value ?? null;
    }
  });

  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }

  const ownerOpenId = process.env.OWNER_OPEN_ID;
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (ownerOpenId && user.openId === ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }

  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export async function getAllUsers() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(users).orderBy(desc(users.createdAt));
}

// ─── 数据源 ───────────────────────────────────────────────────────────────────
export async function getDatasourcesByUserId(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(datasources).where(eq(datasources.userId, userId)).orderBy(desc(datasources.createdAt));
}

export async function getDatasourceById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(datasources).where(eq(datasources.id, id)).limit(1);
  return result[0];
}

export async function createDatasource(data: InsertDatasource) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.insert(datasources).values(data);
}

export async function deleteDatasource(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.delete(datasources).where(eq(datasources.id, id));
}

// ─── 元数据 ───────────────────────────────────────────────────────────────────
export async function getTablesByDatasourceId(datasourceId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(tableMetadata).where(eq(tableMetadata.datasourceId, datasourceId));
}

export async function getFieldsByDatasourceId(datasourceId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(fieldMetadata).where(eq(fieldMetadata.datasourceId, datasourceId));
}

export async function upsertTableMetadata(data: {
  datasourceId: number;
  tableName: string;
  tableComment?: string;
  rowCount?: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const existing = await db
    .select()
    .from(tableMetadata)
    .where(and(eq(tableMetadata.datasourceId, data.datasourceId), eq(tableMetadata.tableName, data.tableName)))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(tableMetadata)
      .set({ tableComment: data.tableComment, rowCount: data.rowCount, scannedAt: new Date() })
      .where(eq(tableMetadata.id, existing[0].id));
    return existing[0].id;
  } else {
    const result = await db.insert(tableMetadata).values({ ...data, scannedAt: new Date() });
    return (result as any).insertId as number;
  }
}

export async function upsertFieldMetadata(data: {
  tableMetadataId: number;
  datasourceId: number;
  tableName: string;
  fieldName: string;
  fieldType: string;
  fieldComment?: string;
  isNullable?: boolean;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const existing = await db
    .select()
    .from(fieldMetadata)
    .where(
      and(
        eq(fieldMetadata.datasourceId, data.datasourceId),
        eq(fieldMetadata.tableName, data.tableName),
        eq(fieldMetadata.fieldName, data.fieldName)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(fieldMetadata)
      .set({ fieldType: data.fieldType, fieldComment: data.fieldComment, isNullable: data.isNullable })
      .where(eq(fieldMetadata.id, existing[0].id));
  } else {
    await db.insert(fieldMetadata).values(data);
  }
}

// ─── 仪表盘 ───────────────────────────────────────────────────────────────────
export async function getDashboardsByUserId(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(dashboards).where(eq(dashboards.userId, userId)).orderBy(desc(dashboards.createdAt));
}

export async function getDashboardById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(dashboards).where(eq(dashboards.id, id)).limit(1);
  return result[0];
}

export async function createDashboard(data: { userId: number; name: string; description?: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.insert(dashboards).values(data);
}

export async function deleteDashboard(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.delete(dashboards).where(eq(dashboards.id, id));
}

export async function saveDashboardLayout(id: number, layoutConfig: unknown) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.update(dashboards).set({ layoutConfig }).where(eq(dashboards.id, id));
}

// ─── 图表 ─────────────────────────────────────────────────────────────────────
export async function getChartsByDashboardId(dashboardId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(charts).where(eq(charts.dashboardId, dashboardId)).orderBy(charts.gridY, charts.gridX);
}

export async function createChart(data: {
  dashboardId: number;
  userId: number;
  title: string;
  chartType: string;
  echartsOption: unknown;
  datasourceId?: number;
  sqlQuery?: string;
  narrativeSummary?: string;
  gridX?: number;
  gridY?: number;
  gridW?: number;
  gridH?: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.insert(charts).values({
    dashboardId: data.dashboardId,
    userId: data.userId,
    title: data.title,
    chartType: data.chartType,
    echartsOption: data.echartsOption,
    datasourceId: data.datasourceId,
    sqlQuery: data.sqlQuery,
    narrativeSummary: data.narrativeSummary,
    gridX: data.gridX ?? 0,
    gridY: data.gridY ?? 0,
    gridW: data.gridW ?? 6,
    gridH: data.gridH ?? 4,
  });
}

export async function deleteChart(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.delete(charts).where(eq(charts.id, id));
}

// ─── 分析会话 ─────────────────────────────────────────────────────────────────
export async function getAnalysisSessionsByUserId(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(analysisSessions)
    .where(eq(analysisSessions.userId, userId))
    .orderBy(desc(analysisSessions.updatedAt))
    .limit(50);
}

export async function getAnalysisSessionById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(analysisSessions).where(eq(analysisSessions.id, id)).limit(1);
  return result[0];
}

export async function createAnalysisSession(data: InsertAnalysisSession) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.insert(analysisSessions).values(data);
}

export async function updateAnalysisSession(id: number, data: Partial<InsertAnalysisSession>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.update(analysisSessions).set(data).where(eq(analysisSessions.id, id));
}

// ─── 统计 ─────────────────────────────────────────────────────────────────────
export async function getPlatformStats() {
  const db = await getDb();
  if (!db) return { totalUsers: 0, totalDashboards: 0, totalCharts: 0, totalSessions: 0 };

  const [userCount] = await db.select({ value: count() }).from(users);
  const [dashboardCount] = await db.select({ value: count() }).from(dashboards);
  const [chartCount] = await db.select({ value: count() }).from(charts);
  const [sessionCount] = await db.select({ value: count() }).from(analysisSessions);

  return {
    totalUsers: Number(userCount?.value ?? 0),
    totalDashboards: Number(dashboardCount?.value ?? 0),
    totalCharts: Number(chartCount?.value ?? 0),
    totalSessions: Number(sessionCount?.value ?? 0),
  };
}
