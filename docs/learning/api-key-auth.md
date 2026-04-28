# API Key Auth — Core Concepts

## Why Not OAuth?

OAuth is the standard auth protocol for most APIs — but it was designed for humans:

```
OAuth flow:
1. App redirects user to login page (browser required)
2. User clicks "Authorize"
3. Provider redirects back with a code
4. App exchanges code for token

Problem: Step 1 requires a browser. Agents don't have browsers.
```

An AI agent trying to authenticate with an OAuth API hits a dead end at step 1. It can't open a browser, can't click "Authorize", can't receive a redirect.

**API keys are the agent-native alternative.**

---

## How API Key Auth Works

```
1. Developer registers (email + password — human does this once)
2. System generates an API key: ak_live_xxxxxxxxxxxxxxxx
3. Developer copies key into their agent's config
4. Agent includes key in every request:
   Authorization: Bearer ak_live_xxxxxxxxxxxxxxxx
5. Server validates key, identifies the agent, enforces permissions
```

No redirects. No browser. No human in the loop after step 2.

---

## API Key Design

### Format
Use a prefix to make keys identifiable and scannable:
```
ak_live_a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6   ← production
ak_test_a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6   ← sandbox/testnet
```

Prefix benefits:
- GitHub and scanners can detect leaked keys automatically
- Instantly tells you which environment a key belongs to
- Easy to grep for in code

### Generation
Keys must be:
- **Cryptographically random** — not predictable
- **Long enough** — 32+ bytes of entropy (256-bit)
- **Unique** — checked against existing keys before issuing

```typescript
import { randomBytes } from 'crypto'

function generateApiKey(env: 'live' | 'test'): string {
  const secret = randomBytes(32).toString('hex')  // 64 hex chars
  return `ak_${env}_${secret}`
}
```

---

## Storing API Keys Securely

**Never store the raw key.** Store a hash instead — just like passwords.

```
When key is created:
  1. Generate raw key: ak_live_abc123...
  2. Hash it: sha256(raw_key) → stored in DB
  3. Return raw key to user ONCE — they store it, you never see it again

When request comes in:
  1. Extract key from Authorization header
  2. Hash it: sha256(incoming_key)
  3. Look up hash in DB
  4. If found → authenticated. If not → 401.
```

```typescript
import { createHash } from 'crypto'

function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}
```

This way, even if your database is breached, attackers can't use the stored hashes as API keys.

---

## Key Rotation and Scopes

**Rotation**: Users should be able to create new keys and revoke old ones without downtime.

```
GET  /auth/keys          → list all keys (show prefix + last 4 chars only)
POST /auth/keys          → create new key
DELETE /auth/keys/{id}   → revoke key
```

**Scopes** (optional but powerful): limit what each key can do.

```json
{
  "keyId": "key_abc",
  "scopes": ["payments:send", "payments:read", "fx:read"],
  "createdAt": "2026-04-28T00:00:00Z"
}
```

A key with only `fx:read` can check rates but can't send payments. Useful when:
- You want to give a read-only key to a monitoring agent
- You want separate keys for different agent capabilities

---

## Rate Limiting

API keys should have rate limits to prevent abuse:

```
Per-key limits (example):
  - 100 requests/minute
  - 1,000 transactions/day
  - Max single payment: $10,000

Response when limit hit:
  HTTP 429 Too Many Requests
  {
    "error": "rate_limit_exceeded",
    "retryAfter": 45,      ← seconds until they can retry
    "limit": 100,
    "window": "1m"
  }
```

Always return `retryAfter` — agents use it to back off intelligently instead of hammering the API.

---

## Middleware Pattern (Fastify)

```typescript
import { FastifyRequest, FastifyReply } from 'fastify'
import { createHash } from 'crypto'
import { db } from '../db'

async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  const authHeader = request.headers.authorization
  
  if (!authHeader?.startsWith('Bearer ')) {
    return reply.status(401).send({ error: 'missing_api_key' })
  }

  const rawKey = authHeader.slice(7)
  const keyHash = createHash('sha256').update(rawKey).digest('hex')

  const keyRecord = await db.apiKeys.findOne({ hash: keyHash })
  
  if (!keyRecord || keyRecord.revokedAt) {
    return reply.status(401).send({ error: 'invalid_api_key' })
  }

  // Attach identity to request for downstream use
  request.agentId = keyRecord.agentId
  request.scopes = keyRecord.scopes
}
```

---

## Programmatic KYC — The Agent Onboarding Flow

Traditional KYC requires a human to:
1. Fill a form
2. Upload a photo of their ID
3. Take a selfie
4. Wait for manual review

AgentKit's programmatic KYC:
```
Step 1 — Register
POST /auth/register
{ "email": "agent@company.com", "name": "Acme Corp Agent" }
→ { "agentId": "agt_abc", "apiKey": "ak_test_xxx" }   ← sandbox key immediately

Step 2 — Submit KYC documents
POST /auth/kyc
Authorization: Bearer ak_test_xxx
{
  "businessName": "Acme Corp",
  "registrationNumber": "UG-REG-12345",
  "ownerName": "John Doe",
  "ownerIdType": "national_id",
  "ownerIdNumber": "CM12345678",
  "ownerIdDocumentUrl": "https://..."   ← pre-signed S3 URL, agent uploads doc
}
→ { "kycStatus": "pending", "estimatedReview": "2026-04-29T00:00:00Z" }

Step 3 — Poll KYC status
GET /auth/kyc/status
→ { "kycStatus": "approved", "productionKey": "ak_live_yyy", "limits": {...} }
```

Human verifies once (step 2 review). After that, agent operates autonomously forever.

---

## JWT vs API Keys — When to Use What

| | API Keys | JWTs |
|---|---|---|
| Best for | Server-to-server, agents | User sessions, mobile apps |
| Stateless | No (must look up in DB) | Yes (self-contained) |
| Revocable | Immediately | Only via blocklist |
| Expiry | You control | Built-in (exp claim) |
| Size | Short | Larger (base64 encoded) |

AgentKit Africa uses **API keys** for agent identity. JWTs are used internally for short-lived session tokens after the API key is validated (reduces DB lookups on high-traffic routes).

---

## Key Terms Cheatsheet

| Term | Meaning |
|---|---|
| API key | A secret token an agent includes in requests to authenticate |
| Bearer token | Auth scheme: `Authorization: Bearer <token>` |
| Key hash | SHA-256 of the raw key — what gets stored in the DB |
| Scope | Permission attached to a key (e.g. `payments:send`) |
| Rate limit | Max requests per time window for a given key |
| KYC | Know Your Customer — identity verification |
| JWT | JSON Web Token — signed, self-contained token (used internally) |
| Revocation | Invalidating a key so it can no longer authenticate |
