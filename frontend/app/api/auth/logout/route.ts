import { NextResponse } from 'next/server'
import { clearApiKey } from '@/lib/auth'

export async function POST() {
  await clearApiKey()
  return NextResponse.json({ ok: true })
}
