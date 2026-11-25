import "server-only";
import { PrismaClient } from "@prisma/client";

/**
 * Singleton do Prisma Client. Em desenvolvimento o hot reload recria módulos,
 * então reaproveitamos a instância guardada em globalThis.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db: PrismaClient =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
