import { FastifyRequest, FastifyReply } from 'fastify'
import { validateApiKey } from '../api/auth/service'

declare module 'fastify' {
  interface FastifyRequest {
    agentId: string
    scopes: string[]
  }
}

export async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  const authHeader = request.headers.authorization

  if (!authHeader?.startsWith('Bearer ')) {
    return reply.status(401).send({ error: 'missing_api_key' })
  }

  const rawKey = authHeader.slice(7)
  const identity = await validateApiKey(rawKey)

  if (!identity) {
    return reply.status(401).send({ error: 'invalid_api_key' })
  }

  request.agentId = identity.agentId
  request.scopes = identity.scopes
}

export function requireScope(scope: string) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.scopes?.includes(scope)) {
      return reply.status(403).send({ error: 'insufficient_scope', required: scope })
    }
  }
}
