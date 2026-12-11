// Singleton do Prisma Client otimizado para Vercel Serverless e desenvolvimento local.
import { PrismaClient } from "@prisma/client";

const g = globalThis as unknown as { __c10Prisma?: PrismaClient };

export function dbDisponivel(): boolean {
  return Boolean(process.env.DATABASE_URL) && process.env.C10_MEMORY_STORE !== "1";
}

export function getPrisma(): PrismaClient {
  if (!g.__c10Prisma) {
    g.__c10Prisma = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  }
  return g.__c10Prisma;
}
