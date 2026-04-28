import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { createAgent } from './service'
import { authenticate } from '../../middleware/authenticate'
import { submitKyc, getKycStatus } from '../../compliance/kyc'

const registerSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2),
})

const kycSchema = z.object({
  businessName: z.string().min(2),
  registrationNumber: z.string().min(2),
  ownerName: z.string().min(2),
  ownerIdType: z.enum(['national_id', 'passport', 'driving_license']),
  ownerIdNumber: z.string().min(4),
  ownerIdDocumentUrl: z.string().url(),
  country: z.string().length(2),
})

export async function authRoutes(app: FastifyInstance) {
  // POST /auth/register
  app.post('/auth/register', async (request, reply) => {
    const body = registerSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send({ error: 'invalid_request', details: body.error.flatten() })
    }

    try {
      const result = await createAgent(body.data)
      return reply.status(201).send({
        agentId: result.agentId,
        apiKey: result.apiKey,
        note: 'Store this API key securely — it will not be shown again.',
        environment: 'testnet',
      })
    } catch (err: any) {
      if (err.message === 'email_already_registered') {
        return reply.status(409).send({ error: 'email_already_registered' })
      }
      request.log.error(err)
      return reply.status(500).send({ error: 'internal_error' })
    }
  })

  // POST /auth/kyc
  app.post('/auth/kyc', { onRequest: [authenticate] }, async (request, reply) => {
    const body = kycSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send({ error: 'invalid_request', details: body.error.flatten() })
    }

    try {
      const result = await submitKyc(request.agentId, body.data)
      return reply.status(202).send({
        status: result.status,
        submissionId: result.submissionId,
        message: 'KYC submitted for review. Poll GET /auth/kyc/status for updates.',
      })
    } catch (err: any) {
      if (err.message === 'kyc_already_approved') {
        return reply.status(409).send({ error: 'kyc_already_approved' })
      }
      request.log.error(err)
      return reply.status(500).send({ error: 'internal_error' })
    }
  })

  // GET /auth/kyc/status
  app.get('/auth/kyc/status', { onRequest: [authenticate] }, async (request, reply) => {
    const status = await getKycStatus(request.agentId)

    if (!status) {
      return reply.send({ status: 'not_submitted', message: 'Submit KYC via POST /auth/kyc' })
    }

    return reply.send(status)
  })
}
