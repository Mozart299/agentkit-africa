import { FastifyInstance } from 'fastify'
import { authenticate } from '../../middleware/authenticate'
import { getRate } from '../../integrations/fx'

const SUPPORTED = ['USD', 'UGX', 'KES', 'RWF', 'GHS', 'EUR', 'USDC']

export async function fxRoutes(app: FastifyInstance) {
  app.addHook('onRequest', authenticate)

  // GET /fx/rate?from=USD&to=UGX
  app.get('/fx/rate', async (request, reply) => {
    const { from, to } = request.query as { from?: string; to?: string }

    if (!from || !to) {
      return reply.status(400).send({ error: 'missing_params', message: 'from and to are required' })
    }

    // USDC is pegged 1:1 to USD for rate purposes
    const normalizedFrom = from.toUpperCase() === 'USDC' ? 'USD' : from.toUpperCase()
    const normalizedTo = to.toUpperCase() === 'USDC' ? 'USD' : to.toUpperCase()

    const rate = await getRate(normalizedFrom, normalizedTo)

    if (!rate) {
      return reply.status(404).send({
        error: 'rate_not_found',
        message: `No rate available for ${from} → ${to}`,
        supported: SUPPORTED,
      })
    }

    return reply.send({
      from: from.toUpperCase(),
      to: to.toUpperCase(),
      rate: rate.rate,
      timestamp: rate.timestamp,
      validUntil: new Date(rate.validUntilMs).toISOString(),
    })
  })
}
