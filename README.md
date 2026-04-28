# AgentKit Africa

Agent-first financial infrastructure for East Africa. Built for AI agents — no OAuth flows, no browser redirects, no human in the loop.

Covers stablecoin payments (USDC on Stellar), MTN/Airtel Mobile Money, cross-border transfers across East African corridors, and a full MCP server so Claude and other LLM agents can use every primitive as a tool.

---

## What's Inside

| Service | Description |
|---|---|
| **Payments API** | Send/receive USDC on Stellar testnet |
| **Mobile Money** | MTN MoMo + Airtel Money disbursements (UG, KE, RW) |
| **Cross-Border** | FX-aware transfers across UG→KE→RW corridors |
| **KYC** | Programmatic document submission + status polling |
| **MCP Server** | All primitives exposed as Claude tools |
| **Developer Portal** | Next.js dashboard — balance, transactions, playground, KYC |

---

## Architecture

```
[AI Agent / Claude]
     │
     ├── MCP (stdio)  ──►  src/mcp/server.ts
     │
     └── REST API     ──►  Fastify (port 3000)
                               ├── Auth + API keys
                               ├── Payments (Stellar SDK)
                               ├── Mobile Money (MTN + Airtel)
                               ├── FX rates
                               └── Cross-border transfers
                                         │
                               Supabase (Postgres ledger)

[Developer Portal]  ──►  Next.js (port 3001)
```

---

## Prerequisites

- Docker + Docker Compose
- A [Supabase](https://supabase.com) project (free tier works)
- Stellar testnet keypair (generated via Stellar Laboratory or SDK)
- MTN MoMo sandbox credentials
- Airtel Money sandbox credentials

---

## Setup

### 1. Backend environment

Copy and fill in `.env`:

```bash
cp .env.example .env
```

Required vars:

```env
# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key

# Stellar
STELLAR_SECRET_KEY=S...          # testnet keypair secret
STELLAR_NETWORK=testnet

# MTN MoMo
MTN_BASE_URL=https://sandbox.momodeveloper.mtn.com
MTN_SUBSCRIPTION_KEY=your-key
MTN_API_USER=your-uuid
MTN_API_KEY=your-api-key
MTN_ENVIRONMENT=sandbox

# Airtel Money
AIRTEL_CLIENT_ID=your-client-id
AIRTEL_CLIENT_SECRET=your-client-secret
AIRTEL_ENVIRONMENT=sandbox
```

### 2. Frontend environment

```bash
cp frontend/.env.example frontend/.env.local
```

```env
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### 3. Database

Run the schema against your Supabase project:

```bash
# Paste supabase/schema.sql into the Supabase SQL editor, or use the CLI:
supabase db push
```

### 4. Fund the Stellar testnet wallet

```bash
curl "https://friendbot.stellar.org?addr=YOUR_PUBLIC_KEY"
```

---

## Running

```bash
docker compose up --build
```

- API → `http://localhost:3000`
- Developer portal → `http://localhost:3001`

On subsequent runs (no code changes):

```bash
docker compose up
```

Stop everything:

```bash
docker compose down
```

---

## API Quick Reference

```
POST   /auth/register          Register an agent, get an API key
POST   /auth/kyc               Submit KYC documents
GET    /auth/kyc/status        Check KYC status

GET    /balance                USDC wallet balance
POST   /payments/send          Send USDC on Stellar
GET    /payments/:id           Payment status

POST   /mobile-money/send      Send MTN/Airtel mobile money
GET    /mobile-money/:id       Transfer status

GET    /fx/rate?from=&to=      Exchange rate

POST   /transfers              Cross-border transfer
GET    /transfers/:id          Transfer status

GET    /usage                  Aggregated usage metrics
```

Full spec: [`docs/openapi.yaml`](docs/openapi.yaml)  
Agent quickstart: [`docs/agent-quickstart.md`](docs/agent-quickstart.md)

---

## MCP Server (for Claude agents)

Add to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "agentkit-africa": {
      "command": "node",
      "args": ["dist/mcp/server.js"],
      "env": {
        "AGENTKIT_API_KEY": "ak_test_..."
      }
    }
  }
}
```

Available tools: `get_balance`, `send_usdc`, `get_payment_status`, `send_mobile_money`, `get_transfer_status`, `get_fx_rate`, `initiate_transfer`, `get_cross_border_status`, `check_kyc_status`

---

## Supported Corridors

| Corridor | From | To | Rail |
|---|---|---|---|
| `UG_KE` | Uganda (UGX) | Kenya (KES) | USDC |
| `UG_RW` | Uganda (UGX) | Rwanda (RWF) | USDC |
| `KE_UG` | Kenya (KES) | Uganda (UGX) | USDC |
| `KE_RW` | Kenya (KES) | Rwanda (RWF) | USDC |

---

## Project Structure

```
agentkit-africa/
├── src/
│   ├── api/            # Route handlers + service logic
│   ├── integrations/   # Stellar, MTN MoMo, Airtel, FX
│   ├── compliance/     # KYC
│   ├── middleware/     # API key auth
│   └── mcp/            # MCP server
├── frontend/           # Next.js developer portal
├── supabase/
│   └── schema.sql      # Database schema
└── docs/
    ├── openapi.yaml
    ├── agent-quickstart.md
    └── learning/       # Concept deep-dives
```

---

Built for the YC Summer 2026 RFS: *Software for Agents* — with a geographic focus on East Africa.
