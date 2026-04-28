import { FastifyInstance } from 'fastify'
import { authenticate } from '../../middleware/authenticate'
import { db } from '../../db'

export async function usageRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authenticate)

  // GET /usage — aggregated stats for the authenticated agent
  app.get('/usage', async (request, reply) => {
    const agentId = request.agentId

    const [paymentsResult, momoResult, transfersResult, errorsResult] = await Promise.all([
      db.from('payments').select('id, amount, status, created_at').eq('agent_id', agentId),
      db.from('mobile_money_transfers').select('id, amount, currency, status, created_at').eq('agent_id', agentId),
      db.from('transfers').select('id, amount_usd, status, created_at').eq('agent_id', agentId),
      db.from('payments').select('id').eq('agent_id', agentId).eq('status', 'failed'),
    ])

    const payments = paymentsResult.data ?? []
    const momoTransfers = momoResult.data ?? []
    const transfers = transfersResult.data ?? []
    const failedPayments = errorsResult.data ?? []

    const usdcVolume = payments
      .filter((p) => p.status === 'success')
      .reduce((sum, p) => sum + parseFloat(p.amount ?? '0'), 0)

    const last30Days = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()

    const recentPayments = payments.filter((p) => p.created_at > last30Days).length
    const recentMomo = momoTransfers.filter((t) => t.created_at > last30Days).length
    const recentTransfers = transfers.filter((t) => t.created_at > last30Days).length

    return reply.send({
      totals: {
        payments: payments.length,
        momoTransfers: momoTransfers.length,
        crossBorderTransfers: transfers.length,
        failedPayments: failedPayments.length,
      },
      volume: {
        usdcSent: usdcVolume.toFixed(2),
      },
      last30Days: {
        requests: recentPayments + recentMomo + recentTransfers,
        payments: recentPayments,
        momoTransfers: recentMomo,
        crossBorderTransfers: recentTransfers,
      },
      errorRate: payments.length > 0
        ? ((failedPayments.length / payments.length) * 100).toFixed(1) + '%'
        : '0%',
    })
  })
}
