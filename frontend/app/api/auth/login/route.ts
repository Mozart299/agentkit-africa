import { NextRequest, NextResponse } from 'next/server'
import { setApiKey } from '@/lib/auth'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000'

export async function POST(request: NextRequest) {
  const { apiKey } = await request.json()

  if (!apiKey?.startsWith('ak_')) {
    return NextResponse.json({ error: 'Invalid API key format' }, { status: 401 })
  }

  // Validate key against the backend
  const res = await fetch(`${API_BASE}/balance`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  })

  if (!res.ok) {
    return NextResponse.json({ error: 'Invalid API key' }, { status: 401 })
  }

  await setApiKey(apiKey)
  return NextResponse.json({ ok: true })
}
