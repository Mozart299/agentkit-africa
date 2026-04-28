import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { authenticate, requireScope } from '../../middleware/authenticate'
import { initiatePayment, getPayment, getBalance, listPayments } from './service'

const sendSchema = z.object({
  destination: z.string().startsWith('G').length(56),
  amount: z.string().regex(/^\d+(\.\d{1,7})?$/),
  idempotency_key: z.string().min(8).max(64),
  memo: z.string().max(28).optional(),
})

export async function paymentRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authenticate)

  // POST /payments/send
  app.post('/payments/send', { preHandler: [requireScope('payments:send')] }, async (request, reply) => {
    const body = sendSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send({ error: 'invalid_request', details: body.error.flatten() })
    }

    const result = await initiatePayment({
      agentId: request.agentId,
      destination: body.data.destination,
      amount: body.data.amount,
      idempotencyKey: body.data.idempotency_key,
      memo: body.data.memo,
    })

    if (result.status === 'failed') {
      return reply.status(422).send({ status: 'failed', paymentId: result.paymentId, error: result.error })
    }

    return reply.status(201).send({
      status: 'success',
      paymentId: result.paymentId,
      txHash: result.txHash,
      asset: 'USDC',
      network: 'testnet',
    })
  })

  // GET /payments
  app.get('/payments', { preHandler: [requireScope('payments:read')] }, async (request, reply) => {
    const { limit, offset } = request.query as { limit?: string; offset?: string }
    const payments = await listPayments({
      agentId: request.agentId,
      limit: Math.min(parseInt(limit ?? '20'), 100),
      offset: parseInt(offset ?? '0'),
    })
    return reply.send(payments)
  })

  // GET /payments/:id
  app.get('/payments/:id', { preHandler: [requireScope('payments:read')] }, async (request, reply) => {
    const { id } = request.params as { id: string }
    const payment = await getPayment({ agentId: request.agentId, paymentId: id })

    if (!payment) return reply.status(404).send({ error: 'payment_not_found' })

    return reply.send({
      id: payment.id,
      status: payment.status,
      destination: payment.destination,
      amount: payment.amount,
      asset: payment.asset,
      txHash: payment.tx_hash,
      memo: payment.memo,
      error: payment.error,
      createdAt: payment.created_at,
      settledAt: payment.settled_at,
    })
  })

  // GET /balance
  app.get('/balance', { preHandler: [requireScope('balance:read')] }, async (request, reply) => {
    const balance = await getBalance()
    if (balance === null) return reply.status(503).send({ error: 'stellar_account_not_found' })

    return reply.send({
      asset: 'USDC',
      network: 'testnet',
      balance,
      publicKey: process.env.STELLAR_MASTER_PUBLIC_KEY,
    })
  })
}
