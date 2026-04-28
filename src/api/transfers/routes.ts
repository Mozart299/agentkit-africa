import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { authenticate, requireScope } from '../../middleware/authenticate'
import { initiateTransfer, getTransfer, Corridor } from './service'

const transferSchema = z.object({
  corridor: z.enum(['UG_KE', 'UG_RW', 'KE_UG', 'KE_RW']),
  amount_usd: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Must be a valid USD amount e.g. "10.00"'),
  recipient_address: z.string().min(5),
  idempotency_key: z.string().min(8).max(64),
  note: z.string().max(100).optional(),
})

export async function transferRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authenticate)

  // POST /transfers
  app.post('/transfers', { preHandler: [requireScope('payments:send')] }, async (request, reply) => {
    const body = transferSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send({ error: 'invalid_request', details: body.error.flatten() })
    }

    const result = await initiateTransfer({
      agentId: request.agentId,
      corridor: body.data.corridor as Corridor,
      amountUsd: body.data.amount_usd,
      recipientAddress: body.data.recipient_address,
      idempotencyKey: body.data.idempotency_key,
      note: body.data.note,
    })

    if (result.status === 'failed') {
      return reply.status(422).send(result)
    }

    return reply.status(202).send(result)
  })

  // GET /transfers/:id
  app.get('/transfers/:id', { preHandler: [requireScope('payments:read')] }, async (request, reply) => {
    const { id } = request.params as { id: string }
    const transfer = await getTransfer({ agentId: request.agentId, transferId: id })

    if (!transfer) {
      return reply.status(404).send({ error: 'transfer_not_found' })
    }

    return reply.send({
      id: transfer.id,
      status: transfer.status,
      corridor: transfer.corridor,
      amountUsd: transfer.amount_usd,
      sourceAmount: transfer.source_amount,
      destAmount: transfer.dest_amount,
      sourceCurrency: transfer.source_currency,
      destCurrency: transfer.dest_currency,
      fxRate: transfer.fx_rate,
      recipientAddress: transfer.recipient_address,
      note: transfer.note,
      error: transfer.error,
      createdAt: transfer.created_at,
      settledAt: transfer.settled_at,
    })
  })
}
