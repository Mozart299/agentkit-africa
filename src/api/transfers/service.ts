import { db } from '../../db'
import { getRate, convert } from '../../integrations/fx'
import { initiatePayment } from '../payments/service'
import { initiateMoMoTransfer } from '../mobile-money/service'

export type Corridor = 'UG_KE' | 'UG_RW' | 'KE_UG' | 'KE_RW'

const CORRIDOR_CONFIG: Record<Corridor, { sourceCurrency: string; destCurrency: string; rail: 'usdc' | 'momo' }> = {
  UG_KE: { sourceCurrency: 'UGX', destCurrency: 'KES', rail: 'usdc' },
  UG_RW: { sourceCurrency: 'UGX', destCurrency: 'RWF', rail: 'usdc' },
  KE_UG: { sourceCurrency: 'KES', destCurrency: 'UGX', rail: 'usdc' },
  KE_RW: { sourceCurrency: 'KES', destCurrency: 'RWF', rail: 'usdc' },
}

export async function initiateTransfer(params: {
  agentId: string
  corridor: Corridor
  amountUsd: string       // agent always specifies amount in USD
  recipientAddress: string // Stellar address or phone number depending on corridor
  idempotencyKey: string
  note?: string
}): Promise<{
  status: 'success' | 'pending' | 'failed'
  transferId?: string
  fxRate?: number
  sourceAmount?: string
  destAmount?: string
  sourceCurrency?: string
  destCurrency?: string
  error?: string
}> {
  const { agentId, corridor, amountUsd, recipientAddress, idempotencyKey, note } = params

  // Check for duplicate
  const { data: existing } = await db
    .from('transfers')
    .select('id, status, fx_rate, source_amount, dest_amount, source_currency, dest_currency')
    .eq('agent_id', agentId)
    .eq('idempotency_key', idempotencyKey)
    .single()

  if (existing) {
    return {
      status: existing.status,
      transferId: existing.id,
      fxRate: existing.fx_rate,
      sourceAmount: existing.source_amount,
      destAmount: existing.dest_amount,
      sourceCurrency: existing.source_currency,
      destCurrency: existing.dest_currency,
    }
  }

  const corridorConfig = CORRIDOR_CONFIG[corridor]
  if (!corridorConfig) {
    return { status: 'failed', error: `unsupported_corridor: ${corridor}` }
  }

  // Get FX rate: USD → destination currency
  const fxRate = await getRate('USD', corridorConfig.destCurrency)
  if (!fxRate) {
    return { status: 'failed', error: `fx_rate_unavailable_for_${corridorConfig.destCurrency}` }
  }

  const usdAmount = parseFloat(amountUsd)
  const destAmount = convert(usdAmount, fxRate.rate)
  const sourceAmount = convert(usdAmount, (await getRate('USD', corridorConfig.sourceCurrency))?.rate ?? 1)

  // Create transfer record
  const { data: transfer, error: insertError } = await db
    .from('transfers')
    .insert({
      agent_id: agentId,
      corridor,
      rail: corridorConfig.rail,
      amount_usd: amountUsd,
      source_amount: sourceAmount.toString(),
      dest_amount: destAmount.toString(),
      source_currency: corridorConfig.sourceCurrency,
      dest_currency: corridorConfig.destCurrency,
      recipient_address: recipientAddress,
      fx_rate: fxRate.rate,
      idempotency_key: idempotencyKey,
      note: note ?? null,
      status: 'pending',
    })
    .select('id')
    .single()

  if (insertError || !transfer) {
    return { status: 'failed', error: 'failed_to_create_transfer_record' }
  }

  // Route to the appropriate rail
  let result: { status: 'success' | 'pending' | 'failed'; error?: string }

  if (corridorConfig.rail === 'usdc') {
    const payment = await initiatePayment({
      agentId,
      destination: recipientAddress,
      amount: amountUsd,
      idempotencyKey,
      memo: note,
    })
    result = { status: payment.status, error: payment.error }
  } else {
    const momo = await initiateMoMoTransfer({
      agentId,
      recipientPhone: recipientAddress,
      amount: destAmount.toString(),
      currency: corridorConfig.destCurrency,
      idempotencyKey,
      note,
    })
    result = { status: momo.status, error: momo.error }
  }

  await db
    .from('transfers')
    .update({ status: result.status, error: result.error ?? null })
    .eq('id', transfer.id)

  return {
    status: result.status,
    transferId: transfer.id,
    fxRate: fxRate.rate,
    sourceAmount: sourceAmount.toString(),
    destAmount: destAmount.toString(),
    sourceCurrency: corridorConfig.sourceCurrency,
    destCurrency: corridorConfig.destCurrency,
    error: result.error,
  }
}

export async function getTransfer(params: { agentId: string; transferId: string }) {
  const { data, error } = await db
    .from('transfers')
    .select('*')
    .eq('id', params.transferId)
    .eq('agent_id', params.agentId)
    .single()

  if (error || !data) return null
  return data
}
