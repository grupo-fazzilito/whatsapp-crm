import 'server-only'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@/generated/prisma/client'
import { normalizeArgs } from './compat'
import { resultCompat } from './result-compat'

function createBaseClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL is not set')
  const adapter = new PrismaPg({
    connectionString,
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
  })
  return new PrismaClient({ adapter })
}

function createClient() {
  return baseClient()
    .$extends({
      name: 'args-compat',
      query: {
        $allModels: {
          // 'YYYY-MM-DD' strings for DATE columns, as the app sent them to PostgREST.
          async $allOperations({ model, args, query }) {
            return query(normalizeArgs(model, args) as typeof args)
          },
        },
      },
    })
    .$extends(resultCompat)
    .$extends({
      name: 'push-mirror',
      query: {
        notifications: {
          // Every in-app notification also goes to the recipient's phones (mobile app).
          async create({ args, query }) {
            const row = await query(args)
            mirrorToPush([args.data])
            return row
          },
          async createMany({ args, query }) {
            const res = await query(args)
            mirrorToPush(Array.isArray(args.data) ? args.data : [args.data])
            return res
          },
        },
      },
    })
}

/** Fire-and-forget; loaded lazily (src/lib/push imports this module). */
function mirrorToPush(rows: unknown[]) {
  import('@/lib/push/server')
    .then((m) => m.pushForNotifications(rows as Parameters<typeof m.pushForNotifications>[0]))
    .catch((err) => console.error('[push] mirror:', err instanceof Error ? err.message : err))
}

export type Db = ReturnType<typeof createClient>

// One connection pool per process (dev reloads reuse it).
const globalForPrisma = globalThis as unknown as { prisma?: Db; prismaBase?: PrismaClient }

/**
 * Plain Prisma client (no row reshaping): only for libraries that expect
 * Prisma's own types, such as Better Auth's adapter. Shares the pool.
 */
export function baseClient(): PrismaClient {
  if (!globalForPrisma.prismaBase) globalForPrisma.prismaBase = createBaseClient()
  return globalForPrisma.prismaBase
}

function client(): Db {
  if (!globalForPrisma.prisma) globalForPrisma.prisma = createClient()
  return globalForPrisma.prisma
}

/**
 * Unscoped client: platform tasks only (crons, webhooks from providers,
 * auth, admin panel). Workspace code must use `tenantDb(workspaceId)`.
 * Rows come back like PostgREST rows (see ./result-compat.ts).
 * Created on first use, so importing this module needs no DATABASE_URL.
 */
export const prisma: Db = new Proxy({} as Db, {
  get(_target, prop) {
    const c = client()
    const value = Reflect.get(c, prop, c)
    return typeof value === 'function' ? value.bind(c) : value
  },
})
