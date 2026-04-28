import Fastify from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import { config } from './config'
import { authRoutes } from './api/auth/routes'
import { paymentRoutes } from './api/payments/routes'
import { mobileMoneRoutes } from './api/mobile-money/routes'
import { fxRoutes } from './api/fx/routes'
import { transferRoutes } from './api/transfers/routes'
import { usageRoutes } from './api/usage/routes'

export async function buildServer() {
  const app = Fastify({
    logger: {
      level: config.nodeEnv === 'production' ? 'warn' : 'info',
      transport:
        config.nodeEnv !== 'production'
          ? { target: 'pino-pretty', options: { colorize: true } }
          : undefined,
    },
  })

  await app.register(helmet)
  await app.register(cors, { origin: false })

  app.get('/health', async () => ({ status: 'ok', version: '1.0.0' }))

  await app.register(authRoutes)
  await app.register(paymentRoutes)
  await app.register(mobileMoneRoutes)
  await app.register(fxRoutes)
  await app.register(transferRoutes)
  await app.register(usageRoutes)

  return app
}

async function start() {
  const app = await buildServer()
  await app.listen({ port: config.port, host: '0.0.0.0' })
}

start().catch((err) => {
  console.error(err)
  process.exit(1)
})
