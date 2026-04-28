const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000'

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
  return request<any[]>(`/payments?limit=${limit}&offset=${offset}`, apiKey)
}

export async function listMoMoTransfers(apiKey: string, limit = 20, offset = 0) {
  return request<any[]>(`/mobile-money?limit=${limit}&offset=${offset}`, apiKey)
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
  return request<any>('/payments/send', apiKey, { method: 'POST', body: JSON.stringify(payload) })
}

export async function sendMobileMoney(apiKey: string, payload: {
  recipient_phone: string
  amount: string
  currency: string
  idempotency_key: string
  note?: string
}) {
  return request<any>('/mobile-money/send', apiKey, { method: 'POST', body: JSON.stringify(payload) })
}

export async function initiateTransfer(apiKey: string, payload: {
  corridor: string
  amount_usd: string
  recipient_address: string
  idempotency_key: string
  note?: string
}) {
  return request<any>('/transfers', apiKey, { method: 'POST', body: JSON.stringify(payload) })
}
