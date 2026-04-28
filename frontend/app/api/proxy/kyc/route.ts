import { NextRequest, NextResponse } from 'next/server'
import { getApiKey } from '@/lib/auth'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000'

export async function GET() {
  const apiKey = await getApiKey()
  if (!apiKey) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 })

  const res = await fetch(`${API_BASE}/auth/kyc/status`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  })
  return NextResponse.json(await res.json(), { status: res.status })
}

export async function POST(request: NextRequest) {
  const apiKey = await getApiKey()
  if (!apiKey) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 })

  const body = await request.json()
  const res = await fetch(`${API_BASE}/auth/kyc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(body),
  })
  return NextResponse.json(await res.json(), { status: res.status })
}
