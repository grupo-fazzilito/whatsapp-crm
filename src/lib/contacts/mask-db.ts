import 'server-only'
import type { TenantDb } from '@/lib/db/tenant'
import { MASKED_FIELDS, maskDeep } from './mask'

const WRITES = new Set(['update', 'updateMany', 'updateManyAndReturn', 'upsert'])

/**
 * The member's database client when they may not see customers' phone and
 * email: every read comes back masked, and updates can't change those
 * fields (they would only hold the masked value). Raw SQL is not covered.
 */
export function maskingDb(db: TenantDb): TenantDb {
  return db.$extends({
    name: 'contact-data-mask',
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          let a = args
          const fields = model ? MASKED_FIELDS[model] : undefined
          if (fields && WRITES.has(operation)) {
            const strip = (data: unknown) => {
              if (!data || typeof data !== 'object') return data
              const copy = { ...(data as Record<string, unknown>) }
              for (const k of Object.keys(fields)) delete copy[k]
              return copy
            }
            const x = { ...(args as Record<string, unknown>) }
            if ('data' in x) x.data = strip(x.data)
            if ('update' in x) x.update = strip(x.update)
            a = x as typeof args
          }
          const result = await query(a)
          return maskDeep(result, model ?? null) as typeof result
        },
      },
    },
  }) as unknown as TenantDb
}
