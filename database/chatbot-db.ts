import "server-only";
import { Pool } from "pg";
import { query as primaryQuery } from "./client";
import { databaseConnection } from "./tls";

declare global {
  var __chatbotPgPool: Pool | null | undefined;
}

/**
 * Kết nối chuyên biệt cho Database Chatbot (`trovio_chatbot`).
 * - Nếu khai báo `CHATBOT_DATABASE_URL`, tạo Pool độc lập trỏ tới cluster PostgreSQL riêng của Chatbot.
 * - Mặc định tái sử dụng kết nối ấm của PostgreSQL hệ thống trên schema cô lập hoàn toàn `trovio_chatbot`
 *   để loại bỏ trễ cold-start trên môi trường Serverless (Vercel + Neon).
 */
function getDedicatedChatbotPool(): Pool | null {
  const customUrl = process.env.CHATBOT_DATABASE_URL?.trim();
  if (!customUrl) return null;

  if (!global.__chatbotPgPool) {
    global.__chatbotPgPool = new Pool({
      ...databaseConnection(customUrl),
      max: process.env.NODE_ENV === "production" ? 4 : 8,
      min: 1,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 12_000,
      statement_timeout: 15_000,
      query_timeout: 15_000,
      keepAlive: true,
      application_name: "trovio-chatbot-db",
    });

    global.__chatbotPgPool.on("error", (err) => {
      console.warn("[chatbot-pg] idle client error:", err.message);
    });
  }

  return global.__chatbotPgPool;
}

export async function chatbotQuery<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const dedicatedPool = getDedicatedChatbotPool();
  if (dedicatedPool) {
    const res = await dedicatedPool.query(sql, params);
    return res.rows as T[];
  }
  return primaryQuery<T>(sql, params);
}
