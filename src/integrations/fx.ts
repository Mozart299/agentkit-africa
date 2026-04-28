// Uses fawazahmed0/exchange-api — free, no API key, no rate limits
// Docs: https://github.com/fawazahmed0/exchange-api

const BASE_URL = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies'
const FALLBACK_URL = 'https://latest.currency-api.pages.dev/v1/currencies'

export type FxRate = {
  from: string
  to: string
  rate: number
  timestamp: string
  validUntilMs: number
}

// Simple in-memory cache — rates are valid for 5 minutes
const cache = new Map<string, FxRate>()
const CACHE_TTL_MS = 5 * 60 * 1000

export async function getRate(from: string, to: string): Promise<FxRate | null> {
  const key = `${from}_${to}`
  const cached = cache.get(key)
  if (cached && Date.now() < cached.validUntilMs) return cached

  const fromLower = from.toLowerCase()
  const toLower = to.toLowerCase()

  let data: any = null

  for (const base of [BASE_URL, FALLBACK_URL]) {
    try {
      const res = await fetch(`${base}/${fromLower}.json`)
      if (!res.ok) continue
      data = await res.json()
      break
    } catch {
      continue
    }
  }

  if (!data || !data[fromLower]?.[toLower]) return null

  const rate: FxRate = {
    from: from.toUpperCase(),
    to: to.toUpperCase(),
    rate: data[fromLower][toLower],
    timestamp: new Date().toISOString(),
    validUntilMs: Date.now() + CACHE_TTL_MS,
  }

  cache.set(key, rate)
  return rate
}

export function convert(amount: number, rate: number): number {
  return Math.round(amount * rate * 100) / 100
}
