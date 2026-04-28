'use server'

import { cookies } from 'next/headers'

const COOKIE = 'agentkit_key'

export async function getApiKey(): Promise<string | null> {
  const store = await cookies()
  return store.get(COOKIE)?.value ?? null
}

export async function setApiKey(key: string) {
  const store = await cookies()
  store.set(COOKIE, key, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: '/',
  })
}

export async function clearApiKey() {
  const store = await cookies()
  store.delete(COOKIE)
}
