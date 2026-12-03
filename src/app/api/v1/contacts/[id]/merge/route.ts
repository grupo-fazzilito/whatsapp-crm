import { apiRoute, badRequest, jsonBody, notFound } from '@/lib/public-api/http'
import { getContact } from '@/lib/public-api/contacts'
import { MergeError, mergeContacts, parseChoices } from '@/lib/crm/merge'

type P = { id: string }

/**
 * POST /api/v1/contacts/{id}/merge { source_id, fields?, custom_values? }
 * Merges contact `source_id` into {id} (which stays) and deletes the source.
 */
export const POST = apiRoute<P>({ resource: 'contacts', access: 'write' }, async ({ ctx, params, request }) => {
  const body = await jsonBody(request)
  if (typeof body.source_id !== 'string') throw badRequest('source_id is required')
  const choices = parseChoices({ fields: body.fields, custom_values: body.custom_values })
  if (!choices) throw badRequest("fields / custom_values values must be 'source' or 'target'")
  try {
    const { moved } = await mergeContacts(ctx.workspace.id, { targetId: params.id, sourceId: body.source_id, choices })
    return { data: await getContact(ctx.workspace.id, params.id), moved }
  } catch (err) {
    if (err instanceof MergeError) throw err.code === 'not_found' ? notFound('Contact') : badRequest('source_id must be another contact')
    throw err
  }
})
