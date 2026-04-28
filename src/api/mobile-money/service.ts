import { db } from '../../db'
import { sendMoMoPayment, checkMoMoStatus, isPhoneActive } from '../../integrations/mtn-momo'
import { sendAirtelPayment, checkAirtelStatus } from '../../integrations/airtel'

export type MobileMoneyProvider = 'mtn' | 'airtel'

export async function initiateMoMoTransfer(params: {
  agentId: string
  recipientPhone: string
  amount: string
  currency: string
  idempotencyKey: string
  note?: string
  provider?: MobileMoneyProvider
}): Promise<{
  status: 'success' | 'pending' | 'failed'
  transferId?: string
  transactionId?: string
  error?: string
}> {
  const { agentId, recipientPhone, amount, currency, idempotencyKey, note, provider = 'mtn' } = params

  // Return existing result for duplicate idempotency key
  const { data: existing } = await db
    .from('mobile_money_transfers')
    .select('id, status, mtn_transaction_id')
    .eq('agent_id', agentId)
    .eq('idempotency_key', idempotencyKey)
    .single()

  if (existing) {
    return {
      status: existing.status,
      transferId: existing.id,
      transactionId: existing.mtn_transaction_id ?? undefined,
    }
  }

  // Validate phone is active (MTN only — Airtel doesn't have a pre-check)
  if (provider === 'mtn') {
    const active = await isPhoneActive(recipientPhone)
    if (!active) {
      return { status: 'failed', error: 'recipient_phone_not_active_on_momo' }
    }
  }

  // Create transfer record
  const { data: transfer, error: insertError } = await db
    .from('mobile_money_transfers')
    .insert({
      agent_id: agentId,
      recipient_phone: recipientPhone,
      amount,
      currency,
      idempotency_key: idempotencyKey,
      provider,
      note: note ?? null,
      status: 'pending',
    })
    .select('id')
    .single()

  if (insertError || !transfer) {
    return { status: 'failed', error: 'failed_to_create_transfer_record' }
  }

  const result = provider === 'airtel'
    ? await sendAirtelPayment({ amount, recipientPhone, reference: idempotencyKey })
    : await sendMoMoPayment({ amount, currency, recipientPhone, externalId: idempotencyKey, payeeNote: note })

  if (result.status === 'failed') {
    await db
      .from('mobile_money_transfers')
      .update({ status: 'failed', error: result.reason })
      .eq('id', transfer.id)

    return { status: 'failed', transferId: transfer.id, error: result.reason }
  }

  await db
    .from('mobile_money_transfers')
    .update({ mtn_transaction_id: result.transactionId })
    .eq('id', transfer.id)

  return { status: 'pending', transferId: transfer.id, transactionId: result.transactionId }
}

export async function listMoMoTransfers(params: { agentId: string; limit: number; offset: number }) {
  const { data } = await db
    .from('mobile_money_transfers')
    .select('id, status, recipient_phone, amount, currency, mtn_transaction_id, note, error, created_at, settled_at')
    .eq('agent_id', params.agentId)
    .order('created_at', { ascending: false })
    .range(params.offset, params.offset + params.limit - 1)

  return data ?? []
}

export async function getMoMoTransfer(params: { agentId: string; transferId: string }) {
  const { data, error } = await db
    .from('mobile_money_transfers')
    .select('*')
    .eq('id', params.transferId)
    .eq('agent_id', params.agentId)
    .single()

  if (error || !data) return null

  // If pending, check latest status from MTN
  if (data.status === 'pending' && data.mtn_transaction_id) {
    const latest = data.provider === 'airtel'
      ? await checkAirtelStatus(data.mtn_transaction_id)
      : await checkMoMoStatus(data.mtn_transaction_id)

    if (latest.status === 'success') {
      await db
        .from('mobile_money_transfers')
        .update({ status: 'success', settled_at: new Date().toISOString() })
        .eq('id', data.id)
      return { ...data, status: 'success' }
    }

    if (latest.status === 'failed') {
      await db
        .from('mobile_money_transfers')
        .update({ status: 'failed', error: latest.reason })
        .eq('id', data.id)
      return { ...data, status: 'failed', error: latest.reason }
    }
  }

  return data
}
