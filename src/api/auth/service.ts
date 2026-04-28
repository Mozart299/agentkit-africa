import { createHash, randomBytes } from 'crypto'
import { db } from '../../db'
import { config } from '../../config'

export function generateApiKey(env: 'live' | 'test'): string {
  const secret = randomBytes(32).toString('hex')
  return `${config.apiKeyPrefix}_${env}_${secret}`
}

export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}

export async function createAgent(params: {
  email: string
  name: string
}): Promise<{ agentId: string; apiKey: string }> {
  const { email, name } = params

  const { data: existing } = await db
    .from('agents')
    .select('id')
    .eq('email', email)
    .single()

  if (existing) throw new Error('email_already_registered')

  const rawKey = generateApiKey('test')
  const keyHash = hashApiKey(rawKey)

  const { data: agent, error } = await db
    .from('agents')
    .insert({ email, name, kyc_status: 'pending' })
    .select('id')
    .single()

  if (error || !agent) throw new Error('failed_to_create_agent')

  const { error: keyError } = await db.from('api_keys').insert({
    agent_id: agent.id,
    key_hash: keyHash,
    key_prefix: rawKey.slice(0, 12),
    env: 'test',
    scopes: ['payments:send', 'payments:read', 'balance:read'],
  })

  if (keyError) throw new Error('failed_to_create_api_key')

  return { agentId: agent.id, apiKey: rawKey }
}

export async function validateApiKey(
  rawKey: string
): Promise<{ agentId: string; scopes: string[] } | null> {
  const keyHash = hashApiKey(rawKey)

  const { data } = await db
    .from('api_keys')
    .select('agent_id, scopes, revoked_at')
    .eq('key_hash', keyHash)
    .single()

  if (!data || data.revoked_at) return null

  return { agentId: data.agent_id, scopes: data.scopes }
}
