import { db } from '../../db'
import { sendUsdc, getUsdcBalance } from '../../integrations/stellar'
import { config } from '../../config'

export async function initiatePayment(params: {
  agentId: string
  destination: string
  amount: string
  idempotencyKey: string
  memo?: string
}): Promise<{
  status: 'success' | 'failed'
  paymentId?: string
  txHash?: string
  error?: string
}> {
  const { agentId, destination, amount, idempotencyKey, memo } = params

  // Check for existing payment with this idempotency key
  const { data: existing } = await db
    .from('payments')
    .select('id, status, tx_hash')
    .eq('agent_id', agentId)
    .eq('idempotency_key', idempotencyKey)
    .single()

  if (existing) {
    return {
      status: existing.status === 'success' ? 'success' : 'failed',
      paymentId: existing.id,
      txHash: existing.tx_hash ?? undefined,
    }
  }

  // Create payment record
  const { data: payment, error: insertError } = await db
    .from('payments')
    .insert({
      agent_id: agentId,
      destination,
      amount,
      asset: 'USDC',
      network: config.stellar.network,
      idempotency_key: idempotencyKey,
      memo: memo ?? null,
      status: 'pending',
    })
    .select('id')
    .single()

  if (insertError || !payment) {
    return { status: 'failed', error: 'failed_to_create_payment_record' }
  }

  // Execute on Stellar
  const result = await sendUsdc({ destination, amount, idempotencyKey, memo })

  const finalStatus = result.status === 'success' ? 'success' : 'failed'

  await db
    .from('payments')
    .update({
      status: finalStatus,
      tx_hash: result.status === 'success' ? result.txHash : null,
      ledger: result.status === 'success' ? result.ledger : null,
      settled_at: result.status === 'success' ? result.createdAt : null,
      error: result.status === 'failed' ? result.error : null,
    })
    .eq('id', payment.id)

  return {
    status: finalStatus,
    paymentId: payment.id,
    txHash: result.status === 'success' ? result.txHash : undefined,
    error: result.status === 'failed' ? result.error : undefined,
  }
}

export async function getPayment(params: { agentId: string; paymentId: string }) {
  const { data, error } = await db
    .from('payments')
    .select('*')
    .eq('id', params.paymentId)
    .eq('agent_id', params.agentId)
    .single()

  if (error || !data) return null
  return data
}

export async function listPayments(params: { agentId: string; limit: number; offset: number }) {
  const { data } = await db
    .from('payments')
    .select('id, status, destination, amount, asset, tx_hash, memo, error, created_at, settled_at')
    .eq('agent_id', params.agentId)
    .order('created_at', { ascending: false })
    .range(params.offset, params.offset + params.limit - 1)

  return data ?? []
}

export async function getBalance(publicKey?: string) {
  const key = publicKey ?? config.stellar.masterPublicKey
  return getUsdcBalance(key)
}
