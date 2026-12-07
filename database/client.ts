import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { Pool, type PoolClient } from "pg";
import { databaseConnection } from "./tls";
import { serverEnvironment } from "@/lib/server-env";

declare global {
  var __pgPool: Pool | null | undefined;
}

type TransactionContext = { client: PoolClient; afterCommit: Set<() => void> };
const transaction = new AsyncLocalStorage<TransactionContext>();

// Ngưỡng cảnh báo truy vấn chậm (Slow Query Threshold) tính bằng ms
const SLOW_QUERY_THRESHOLD_MS = Number(process.env.PG_SLOW_QUERY_MS) || 1200;

export function getPool(): Pool {
  if (!global.__pgPool) {
    const dbUrl = serverEnvironment().databaseUrl;
    global.__pgPool = new Pool({
      ...databaseConnection(dbUrl),
      // Kích thước Pool chuẩn cho Serverless PostgreSQL (Neon): min=0 để DB tự động auto-suspend khi nhàn rỗi, không đốt cạn hạn mức CU-hours
      max: Number(process.env.PG_POOL_MAX) || (process.env.NODE_ENV === "production" ? 5 : 8),
      min: Number(process.env.PG_POOL_MIN ?? 0),
      idleTimeoutMillis: 10000,
      allowExitOnIdle: true,
      connectionTimeoutMillis: Number(process.env.PG_CONNECT_TIMEOUT_MS) || 15000,

      // Ngắt truy vấn/khóa treo để pool không bị giữ cạn tài nguyên.
      statement_timeout: process.env.NODE_ENV === "production" ? 15000 : 30000,
      query_timeout: process.env.NODE_ENV === "production" ? 15000 : 30000,
      lock_timeout: 5000,

      // Duy trì kết nối TCP sống, chống đứt kết nối qua Cloud NAT / Firewalls
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,

      // Định danh ứng dụng cho pg_stat_activity
      application_name: "trovio-web-api",


    });

    global.__pgPool.on("error", (error) => {
      console.warn("[pg] idle client error:", error.message);
    });
  }
  return global.__pgPool;
}

/**
 * Đo lường hiệu năng kết nối và độ trễ Database (Ping Database)
 */
export async function pingDb(): Promise<{
  ok: boolean;
  latencyMs: number;
  pool: { total: number; idle: number; waiting: number };
}> {
  const pool = getPool();
  const start = performance.now();
  try {
    await pool.query("SELECT 1 AS ping");
    const latencyMs = Math.round((performance.now() - start) * 10) / 10;
    return {
      ok: true,
      latencyMs,
      pool: {
        total: pool.totalCount ?? 0,
        idle: pool.idleCount ?? 0,
        waiting: pool.waitingCount ?? 0,
      },
    };
  } catch {
    return {
      ok: false,
      latencyMs: -1,
      pool: {
        total: pool?.totalCount ?? 0,
        idle: pool?.idleCount ?? 0,
        waiting: pool?.waitingCount ?? 0,
      },
    };
  }
}

/**
 * Trả về thông số sức khỏe của Connection Pool
 */
export function getPoolMetrics() {
  const pool = getPool();
  return {
    total: pool?.totalCount ?? 0,
    idle: pool?.idleCount ?? 0,
    waiting: pool?.waitingCount ?? 0,
  };
}

function formatPgError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message) return error.message;
    const subErrors = (error as { errors?: unknown }).errors;
    if (Array.isArray(subErrors) && subErrors.length > 0) {
      const joined = subErrors.map(formatPgError).filter(Boolean).join("; ");
      if (joined) return joined;
    }
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && code) return `${error.name}: ${code}`;
    return error.name || "Unknown database error";
  }
  return String(error);
}

/**
 * Thực thi câu lệnh SQL với hỗ trợ Transaction Context, Giám sát độ trễ & Tối ưu tham số
 */
export async function query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  const context = transaction.getStore();
  const runner = context?.client ?? getPool();
  const start = performance.now();

  try {
    const result = await runner.query(sql, params);
    const duration = performance.now() - start;

    if (duration > SLOW_QUERY_THRESHOLD_MS && process.env.NODE_ENV !== "test") {
      const snippet = sql.replace(/\s+/g, " ").trim().slice(0, 100);
      console.warn(`[pg:slow-query] ⚠️ ${duration.toFixed(1)}ms: ${snippet}...`);
    }

    return result.rows as T[];
  } catch (error: any) {
    const msg = formatPgError(error);
    // Không retry ở tầng này: kết nối có thể mất sau khi database đã commit một câu ghi.
    if (process.env.NODE_ENV !== "test") {
      console.error("[pg:error]", msg);
    }
    if (error instanceof Error && !error.message) {
      error.message = msg;
    }
    throw error;
  }
}

export function inTransaction(): boolean {
  return Boolean(transaction.getStore());
}

export function afterCommit(callback: () => void): void {
  const context = transaction.getStore();
  if (context) context.afterCommit.add(callback);
  else callback();
}

/** Nested repositories share one connection and commit/rollback the entire workflow. */
export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const active = transaction.getStore();
  if (active) return fn(active.client);
  const client = await getPool().connect();
  const context: TransactionContext = { client, afterCommit: new Set() };
  try {
    await client.query("BEGIN");
    const result = await transaction.run(context, () => fn(client));
    await client.query("COMMIT");
    for (const callback of context.afterCommit) callback();
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

class RejectedResult<T> {
  constructor(readonly result: T) {}
}

export async function withAtomicResult<T extends { ok: boolean }>(
  fn: () => Promise<T>
): Promise<T> {
  try {
    return await withTransaction(async () => {
      const result = await fn();
      if (!result.ok) throw new RejectedResult(result);
      return result;
    });
  } catch (error) {
    if (error instanceof RejectedResult) return error.result;
    throw error;
  }
}
