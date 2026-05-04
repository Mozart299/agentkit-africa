const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000'

export type Payment = {
  id: string
  status: string
  destination: string
  amount: string
  asset?: string
  tx_hash?: string | null
  created_at?: string
}

export type MobileMoneyTransfer = {
  id: string
  status: string
  provider?: string | null
  recipient_phone: string
  amount: string
  currency: string
  mtn_transaction_id?: string | null
  created_at?: string
}

export type PaymentResponse = {
  status: string
  paymentId?: string
  txHash?: string
  asset?: string
  network?: string
  error?: string
}

export type MobileMoneyResponse = {
  status: string
  transferId?: string
  transactionId?: string
  message?: string
  error?: string
}

export type TransferResponse = {
  status: string
  transferId?: string
  error?: string
}

async function request<T>(path: string, apiKey: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...options?.headers,
    },
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'unknown_error' }))
    throw new Error(err.error ?? 'request_failed')
  }

  return res.json()
}

export async function getBalance(apiKey: string) {
  return request<{ asset: string; network: string; balance: string }>('/balance', apiKey)
}

export async function listPayments(apiKey: string, limit = 20, offset = 0) {
  return request<Payment[]>(`/payments?limit=${limit}&offset=${offset}`, apiKey)
}

export async function listMoMoTransfers(apiKey: string, limit = 20, offset = 0) {
  return request<MobileMoneyTransfer[]>(`/mobile-money?limit=${limit}&offset=${offset}`, apiKey)
}

export async function getFxRate(apiKey: string, from: string, to: string) {
  return request<{ from: string; to: string; rate: number; validUntil: string }>(
    `/fx/rate?from=${from}&to=${to}`,
    apiKey
  )
}

export async function sendUsdc(apiKey: string, payload: {
  destination: string
  amount: string
  idempotency_key: string
  memo?: string
}) {
  return request<PaymentResponse>('/payments/send', apiKey, { method: 'POST', body: JSON.stringify(payload) })
}

export async function sendMobileMoney(apiKey: string, payload: {
  recipient_phone: string
  amount: string
  currency: string
  idempotency_key: string
  note?: string
}) {
  return request<MobileMoneyResponse>('/mobile-money/send', apiKey, { method: 'POST', body: JSON.stringify(payload) })
}

export async function initiateTransfer(apiKey: string, payload: {
  corridor: string
  amount_usd: string
  recipient_address: string
  idempotency_key: string
  note?: string
}) {
  return request<TransferResponse>('/transfers', apiKey, { method: 'POST', body: JSON.stringify(payload) })
}
