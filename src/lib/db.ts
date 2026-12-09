import { PrismaClient } from "@prisma/client";

// Reuse one client per serverless instance / dev hot-reload.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** Pooled (PgBouncer) connections such as Neon's "-pooler" host need Prisma's pgbouncer mode. */
function databaseUrl() {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (url.hostname.includes("-pooler") && !url.searchParams.has("pgbouncer")) url.searchParams.set("pgbouncer", "true");
    // Requests wait up to 60 s for a free connection (Prisma's default is 10 s). With a single connection, such as
    // the local PGlite server, a page opened during an import otherwise failed outright instead of loading after it.
    if (!url.searchParams.has("pool_timeout")) url.searchParams.set("pool_timeout", "60");
    return url.toString();
  } catch {
    return raw;
  }
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: databaseUrl(),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

/**
 * The local PGlite database has no autovacuum, so rows an import deletes stay on disk: the relationship table grew to
 * over 1 GB for 128k rows and each import got slower. After an import, reclaim them. Hosted Postgres (Neon) vacuums
 * itself, so this runs for a local database only. VACUUM cannot run over Prisma's pgbouncer mode (its statements are
 * pipelined into one implicit transaction), so a short-lived connection without it is used. Best effort: a failure
 * changes nothing.
 */
export async function vacuumLocalDatabase(tables: string[]) {
  const raw = process.env.DATABASE_URL;
  if (!raw) return;
  try {
    const url = new URL(raw);
    if (!["127.0.0.1", "localhost", "::1"].includes(url.hostname)) return;
    url.searchParams.delete("pgbouncer");
    url.searchParams.set("pool_timeout", "60");
    const db = new PrismaClient({ datasourceUrl: url.toString(), log: ["error"] });
    try {
      await db.$executeRawUnsafe(`VACUUM (ANALYZE) ${tables.map((t) => `"${t.replace(/"/g, "")}"`).join(", ")}`);
    } finally {
      await db.$disconnect();
    }
  } catch (e) {
    console.warn("Vacuum after import skipped:", e instanceof Error ? e.message : e);
  }
}
