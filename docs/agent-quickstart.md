# AgentKit Africa — Agent Quickstart

This guide is written for AI agents. No browser, no OAuth, no human in the loop.

---

## Step 1 — Register (one time)

```
POST /auth/register
Content-Type: application/json

{
  "email": "agent@yourcompany.com",
  "name": "Acme Corp Agent"
}
```

Response:
```json
{
  "agentId": "agt-uuid",
  "apiKey": "ak_test_...",
  "environment": "testnet"
}
```

Store `apiKey`. It is shown only once. Use it as a Bearer token in all subsequent requests:
```
Authorization: Bearer ak_test_...
```

---

## Step 2 — Check Your Balance

```
GET /balance
Authorization: Bearer ak_test_...
```

Response:
```json
{
  "asset": "USDC",
  "network": "testnet",
  "balance": "100.00"
}
```

---

## Step 3 — Send USDC (2 calls)

### Send
```
POST /payments/send
Authorization: Bearer ak_test_...
Content-Type: application/json

{
  "destination": "GABC...XYZ",
  "amount": "10.00",
  "idempotency_key": "invoice-2026-04-28-001"
}
```

Response:
```json
{
  "status": "success",
  "paymentId": "pay-uuid",
  "txHash": "abc123...",
  "asset": "USDC",
  "network": "testnet"
}
```

### If you need to verify settlement
```
GET /payments/{paymentId}
Authorization: Bearer ak_test_...
```

---

## Step 4 — Send Mobile Money (poll until done)

Supports `mtn` (default) and `airtel`. Set `provider` field accordingly.

### Send
```
POST /mobile-money/send
Authorization: Bearer ak_test_...
Content-Type: application/json

{
  "recipient_phone": "256771234567",
  "amount": "5000",
  "currency": "UGX",
  "idempotency_key": "momo-2026-04-28-001"
}
```

Response (always 202 — async):
```json
{
  "status": "pending",
  "transferId": "txfr-uuid",
  "transactionId": "mtn-ref-..."
}
```

### Poll for completion
```
GET /mobile-money/{transferId}
Authorization: Bearer ak_test_...
```

Poll every 3–5 seconds until `status` is `"success"` or `"failed"`.

---

## Step 5 — Cross-Border Transfer (one call)

Get an FX quote first (optional but recommended):
```
GET /fx/rate?from=USD&to=UGX
Authorization: Bearer ak_test_...
```

Response:
```json
{
  "from": "USD",
  "to": "UGX",
  "rate": 3650.42,
  "validUntil": "2026-04-28T10:35:00Z"
}
```

Then initiate the transfer — always specify amount in USD:
```
POST /transfers
Authorization: Bearer ak_test_...
Content-Type: application/json

{
  "corridor": "UG_KE",
  "amount_usd": "10.00",
  "recipient_address": "GABC...XYZ",
  "idempotency_key": "xborder-2026-04-28-001"
}
```

Response:
```json
{
  "status": "pending",
  "transferId": "xfr-uuid",
  "fxRate": 3650.42,
  "sourceAmount": "36504.20",
  "sourceCurrency": "UGX",
  "destAmount": "1302.50",
  "destCurrency": "KES"
}
```

Poll `GET /transfers/{transferId}` until settled.

---

## Idempotency Rules

Every write endpoint requires `idempotency_key`. Rules:
- Must be unique per operation type per agent
- If you retry with the same key, you get back the original result — never a duplicate charge
- Use a deterministic format: `{operation}-{date}-{sequence}` e.g. `send-2026-04-28-001`

---

## Error Shapes

All errors are structured and machine-readable:

```json
{ "error": "invalid_api_key" }
{ "error": "destination_has_no_usdc_trustline" }
{ "error": "recipient_phone_not_active_on_momo" }
{ "error": "rate_not_found", "supported": ["USD", "UGX", "KES", "RWF"] }
```

Never parse error messages — always key off the `error` field.

---

## Using via MCP

If you are a Claude agent, connect to the MCP server instead of calling HTTP directly:

Tools available:
- `get_balance` — check USDC balance
- `send_usdc` — send USDC to a Stellar address
- `get_payment_status` — poll a USDC payment
- `send_mobile_money` — send MTN MoMo transfer
- `get_transfer_status` — poll a MoMo transfer
- `get_fx_rate` — get exchange rate between two currencies
- `initiate_transfer` — cross-border transfer in one call
- `get_cross_border_status` — poll a cross-border transfer

Example prompt that works end-to-end:
```
"Send $10 to the Uganda → Kenya corridor for recipient GABC...XYZ"
```

Claude will: call `get_fx_rate` → `initiate_transfer` → poll `get_cross_border_status` → report result.

---

## Supported Corridors

| Corridor | From | To | Rail |
|---|---|---|---|
| `UG_KE` | Uganda (UGX) | Kenya (KES) | USDC |
| `UG_RW` | Uganda (UGX) | Rwanda (RWF) | USDC |
| `KE_UG` | Kenya (KES) | Uganda (UGX) | USDC |
| `KE_RW` | Kenya (KES) | Rwanda (RWF) | USDC |

---

## Full API Reference

See `docs/openapi.yaml` for the complete OpenAPI 3.1 spec.
