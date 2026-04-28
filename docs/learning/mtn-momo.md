# MTN Mobile Money API — Core Concepts

## What is MTN MoMo API?

MTN Mobile Money (MoMo) is the dominant mobile payment network in Uganda, Ghana, Rwanda, Cameroon, and several other African markets. The **MTN MoMo API** is a developer platform that lets you programmatically initiate MoMo transactions — collections (pulling money from a user) and disbursements (pushing money to a user).

Key products:
| Product | Direction | Use case |
|---|---|---|
| **Collections** | Agent → User's wallet | Charge a customer |
| **Disbursements** | Agent → User's wallet | Pay a contractor, send money |
| **Remittances** | Cross-border transfers | Send to another country |

For AgentKit Africa, **Disbursements** is the primary product — agent pushes money to a mobile wallet.

---

## How Mobile Money Works (Under the Hood)

Mobile money isn't blockchain. It's a ledger operated by MTN:

```
1. Every phone number with MoMo registered has a "wallet" — a balance on MTN's ledger
2. Money moves by updating balances: sender's balance decreases, recipient's increases
3. USSD (*165#) and SMS are the human interface — but the API bypasses all of that
4. The API talks directly to the ledger
```

When your API calls a disbursement:
- You debit your **API wallet** (your funded account on MTN's system)
- MTN credits the recipient's **MoMo wallet**
- Recipient gets an SMS confirmation
- You get a structured result

---

## API Architecture

MTN MoMo API is organized as separate sandbox and production environments, each requiring different credentials.

```
Base URLs:
  Sandbox:    https://sandbox.momodeveloper.mtn.com
  Production: https://momodeveloper.mtn.com  (country-specific)

Products have their own sub-paths:
  /collection/      ← Collections API
  /disbursement/    ← Disbursements API
  /remittance/      ← Remittances API
```

---

## Authentication Flow

MTN MoMo uses a two-step auth:

### Step 1 — API User + API Key (one-time setup)
```
POST /v1_0/apiuser
Body: { "providerCallbackHost": "https://your-api.com" }
Header: X-Reference-Id: <uuid>   ← becomes your API User ID

POST /v1_0/apiuser/{apiUserId}/apikey
← returns your API key
```

### Step 2 — OAuth Token (per session)
```
POST /collection/token/   (or /disbursement/token/)
Header: Authorization: Basic base64(apiUserId:apiKey)
Header: Ocp-Apim-Subscription-Key: <your subscription key>

Response: { "access_token": "eyJ...", "token_type": "access_token", "expires_in": 3600 }
```

Use the access token as a Bearer token for all subsequent API calls. Tokens expire in 1 hour — refresh before they expire.

---

## Making a Disbursement (Sending Money)

### Step 1 — Initiate Transfer
```
POST /disbursement/v1_0/transfer
Header: Authorization: Bearer <access_token>
Header: X-Reference-Id: <uuid>        ← your idempotency key
Header: X-Target-Environment: sandbox
Header: Ocp-Apim-Subscription-Key: <key>

Body:
{
  "amount": "5000",
  "currency": "UGX",
  "externalId": "invoice-001",         ← your reference
  "payee": {
    "partyIdType": "MSISDN",
    "partyId": "256771234567"           ← recipient phone number
  },
  "payerMessage": "Payment for services",
  "payeeNote": "Invoice 001"
}

Response: 202 Accepted   ← async! Not completed yet.
```

The `X-Reference-Id` is your idempotency key. Same UUID = same transaction. If you retry with the same UUID, MTN won't double-charge.

### Step 2 — Poll for Status
```
GET /disbursement/v1_0/transfer/{X-Reference-Id}
Header: Authorization: Bearer <access_token>

Response:
{
  "amount": "5000",
  "currency": "UGX",
  "financialTransactionId": "363440463",
  "externalId": "invoice-001",
  "payee": { "partyIdType": "MSISDN", "partyId": "256771234567" },
  "status": "SUCCESSFUL"   ← or PENDING, FAILED
}
```

Poll every 2–5 seconds. Typical completion: 5–30 seconds.

---

## Status Values

| Status | Meaning |
|---|---|
| `PENDING` | Transaction initiated, waiting for processing |
| `SUCCESSFUL` | Money delivered to recipient's wallet |
| `FAILED` | Transaction failed — check `reason` field |

Common failure reasons:
- `PAYER_NOT_FOUND` — phone number not registered for MoMo
- `NOT_ALLOWED` — regulatory/limit issue
- `INTERNAL_PROCESSING_ERROR` — MTN-side error, safe to retry

---

## Phone Number Format

Always use **MSISDN format** — international format without the `+`:
```
Uganda:  256771234567  (not +256 or 0771234567)
Kenya:   254712345678
Rwanda:  250781234567
```

---

## Sandbox Testing

In sandbox, you don't need real phone numbers or real money. Use MTN's test numbers and simulate outcomes:

```
Test MSISDN: 0248888736 (or any number in sandbox — it's simulated)

To simulate FAILED response: set payerMessage to "FAILED"
To simulate PENDING (then success): set payerMessage to "PENDING"
To simulate TIMEOUT: set payerMessage to "TIMEOUT"
```

---

## Webhooks vs Polling

MTN supports webhooks (callback URLs) but:
- Callbacks assume a human-facing URL
- Callbacks can fail, requiring retry logic anyway
- For agents, **polling is simpler and more reliable**

AgentKit Africa pattern:
```
1. Initiate disbursement → get reference ID
2. Store reference ID
3. Poll /transfer/{referenceId} every 3 seconds
4. Return structured result when status != PENDING
5. Timeout after 60 seconds → return { status: "pending", pollUrl: "..." }
```

---

## Currencies and Limits

| Country | Currency | Typical limits |
|---|---|---|
| Uganda | UGX | 500 – 7,000,000 UGX per tx |
| Kenya | KES | (via Airtel or M-Pesa) |
| Rwanda | RWF | 100 – 1,000,000 RWF per tx |
| Ghana | GHS | 1 – 5,000 GHS per tx |

Exchange rates are not provided by MTN — you need your own FX layer (AgentKit's FX API).

---

## Agent-Friendly Error Handling

Always return structured errors agents can act on:

```typescript
type MoMoResult =
  | { status: "success"; transactionId: string; amount: string; currency: string }
  | { status: "pending"; referenceId: string; pollAfterMs: number }
  | { status: "failed"; reason: string; retryable: boolean }
  | { status: "timeout"; referenceId: string; pollUrl: string }
```

Agents need machine-readable outcomes, not human error messages.

---

## Key Terms Cheatsheet

| Term | Meaning |
|---|---|
| MSISDN | Mobile phone number in international format (no +) |
| X-Reference-Id | UUID you generate — idempotency key for a transaction |
| Subscription Key | Your API product subscription key from MTN developer portal |
| API User | The identity you create to authenticate with the API |
| Disbursement | Sending money OUT from your API wallet to a user |
| Collection | Pulling money IN from a user's wallet |
| PENDING | Transaction in progress — keep polling |
| financialTransactionId | MTN's internal ID for a completed transaction |

---

## Resources

- [MTN MoMo Developer Portal](https://momodeveloper.mtn.com/)
- [momoapi-node — official Node.js SDK](https://github.com/sparkplug/momoapi-node)
- [MoMo Open APIs Sandbox (Postman)](https://www.postman.com/momoapis/momo-open-apis/documentation/0qcufs3/momo-open-apis-sandbox)
- [Testing MTN MoMo Collection API in Sandbox (Postman guide)](https://gist.github.com/chaiwa-berian/5294fdf1360247cf4561c95c8fa740d4)
