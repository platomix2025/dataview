import {
  boolean,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

// ─── 用户表 ───────────────────────────────────────────────────────────────────
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── 数据源表 ─────────────────────────────────────────────────────────────────
export const datasources = mysqlTable("datasources", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 128 }).notNull(),
  description: text("description"),
  host: varchar("host", { length: 256 }).notNull(),
  port: int("port").default(3306).notNull(),
  database: varchar("database", { length: 128 }).notNull(),
  username: varchar("username", { length: 128 }).notNull(),
  password: text("password").notNull(),
  isDefault: boolean("isDefault").default(false).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Datasource = typeof datasources.$inferSelect;
export type InsertDatasource = typeof datasources.$inferInsert;

// ─── 表元数据 ─────────────────────────────────────────────────────────────────
export const tableMetadata = mysqlTable("table_metadata", {
  id: int("id").autoincrement().primaryKey(),
  datasourceId: int("datasourceId").notNull(),
  tableName: varchar("tableName", { length: 128 }).notNull(),
  tableComment: text("tableComment"),
  rowCount: int("rowCount"),
  scannedAt: timestamp("scannedAt").defaultNow().notNull(),
});

export type TableMetadata = typeof tableMetadata.$inferSelect;

// ─── 字段元数据 ───────────────────────────────────────────────────────────────
export const fieldMetadata = mysqlTable("field_metadata", {
  id: int("id").autoincrement().primaryKey(),
  tableMetadataId: int("tableMetadataId").notNull(),
  datasourceId: int("datasourceId").notNull(),
  tableName: varchar("tableName", { length: 128 }).notNull(),
  fieldName: varchar("fieldName", { length: 128 }).notNull(),
  fieldType: varchar("fieldType", { length: 64 }).notNull(),
  fieldComment: text("fieldComment"),
  isNullable: boolean("isNullable").default(true),
  semanticLabel: text("semanticLabel"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type FieldMetadata = typeof fieldMetadata.$inferSelect;

// ─── 仪表盘 ───────────────────────────────────────────────────────────────────
export const dashboards = mysqlTable("dashboards", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 128 }).notNull(),
  description: text("description"),
  layoutConfig: json("layoutConfig"),
  isPublic: boolean("isPublic").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Dashboard = typeof dashboards.$inferSelect;
export type InsertDashboard = typeof dashboards.$inferInsert;

// ─── 图表 ─────────────────────────────────────────────────────────────────────
export const charts = mysqlTable("charts", {
  id: int("id").autoincrement().primaryKey(),
  dashboardId: int("dashboardId").notNull(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  chartType: varchar("chartType", { length: 32 }).notNull(),
  echartsOption: json("echartsOption").notNull(),
  datasourceId: int("datasourceId"),
  sqlQuery: text("sqlQuery"),
  narrativeSummary: text("narrativeSummary"),
  gridX: int("gridX").default(0).notNull(),
  gridY: int("gridY").default(0).notNull(),
  gridW: int("gridW").default(6).notNull(),
  gridH: int("gridH").default(4).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Chart = typeof charts.$inferSelect;
export type InsertChart = typeof charts.$inferInsert;

// ─── 分析会话 ─────────────────────────────────────────────────────────────────
export const analysisSessions = mysqlTable("analysis_sessions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  datasourceId: int("datasourceId").notNull(),
  title: varchar("title", { length: 256 }),
  messages: json("messages"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type AnalysisSession = typeof analysisSessions.$inferSelect;
export type InsertAnalysisSession = typeof analysisSessions.$inferInsert;
