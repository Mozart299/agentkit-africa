import { NextRequest, NextResponse } from 'next/server'
import { getApiKey } from '@/lib/auth'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000'

export async function POST(request: NextRequest) {
  const apiKey = await getApiKey()
  if (!apiKey) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const path = searchParams.get('path') ?? ''
  const method = searchParams.get('method') ?? 'GET'

  // Build query params for GET requests
  const extraParams = new URLSearchParams()
  for (const [k, v] of searchParams.entries()) {
    if (k !== 'path' && k !== 'method') extraParams.set(k, v)
  }

  const { body } = await request.json().catch(() => ({ body: undefined }))

  const qs = method === 'GET' && extraParams.size ? `?${extraParams}` : ''

  const res = await fetch(`${API_BASE}${path}${qs}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: body && method !== 'GET' ? JSON.stringify(body) : undefined,
  })

  const data = await res.json().catch(() => ({}))
  return NextResponse.json(data, { status: res.status })
}
