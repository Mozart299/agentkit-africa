import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { authenticate, requireScope } from '../../middleware/authenticate'
import { initiateMoMoTransfer, getMoMoTransfer, listMoMoTransfers } from './service'

const sendSchema = z.object({
  recipient_phone: z.string().regex(/^\d{9,15}$/, 'Must be MSISDN format e.g. 256771234567'),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  currency: z.enum(['UGX', 'KES', 'RWF', 'GHS', 'EUR']),
  provider: z.enum(['mtn', 'airtel']).default('mtn'),
  idempotency_key: z.string().min(8).max(64),
  note: z.string().max(100).optional(),
})

export async function mobileMoneRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authenticate)

  // POST /mobile-money/send
  app.post('/mobile-money/send', { preHandler: [requireScope('payments:send')] }, async (request, reply) => {
    const body = sendSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send({ error: 'invalid_request', details: body.error.flatten() })
    }

    const result = await initiateMoMoTransfer({
      agentId: request.agentId,
      recipientPhone: body.data.recipient_phone,
      amount: body.data.amount,
      currency: body.data.currency,
      provider: body.data.provider,
      idempotencyKey: body.data.idempotency_key,
      note: body.data.note,
    })

    if (result.status === 'failed') {
      return reply.status(422).send({
        status: 'failed',
        transferId: result.transferId,
        error: result.error,
      })
    }

    return reply.status(202).send({
      status: 'pending',
      transferId: result.transferId,
      transactionId: result.transactionId,
      message: 'Transfer initiated. Poll GET /mobile-money/:id for status.',
    })
  })

  // GET /mobile-money
  app.get('/mobile-money', { preHandler: [requireScope('payments:read')] }, async (request, reply) => {
    const { limit, offset } = request.query as { limit?: string; offset?: string }
    const transfers = await listMoMoTransfers({
      agentId: request.agentId,
      limit: Math.min(parseInt(limit ?? '20'), 100),
      offset: parseInt(offset ?? '0'),
    })
    return reply.send(transfers)
  })

  // GET /mobile-money/:id
  app.get('/mobile-money/:id', { preHandler: [requireScope('payments:read')] }, async (request, reply) => {
    const { id } = request.params as { id: string }
    const transfer = await getMoMoTransfer({ agentId: request.agentId, transferId: id })

    if (!transfer) {
      return reply.status(404).send({ error: 'transfer_not_found' })
    }

    return reply.send({
      id: transfer.id,
      status: transfer.status,
      recipientPhone: transfer.recipient_phone,
      amount: transfer.amount,
      currency: transfer.currency,
      transactionId: transfer.mtn_transaction_id,
      note: transfer.note,
      error: transfer.error,
      createdAt: transfer.created_at,
      settledAt: transfer.settled_at,
    })
  })
}
