# Project: AgentKit Africa — Agent-First Financial Infrastructure

## What I'm Building

A suite of agent-ready financial services APIs built explicitly for AI agents operating
in African markets — starting with stablecoin payments, cross-border transfers, and
mobile money bridges. Machine-readable interfaces, MCP servers, thorough docs, and
programmatic onboarding. No human-in-the-loop required.

Aligned with YC Summer 2026 RFS: "Software for Agents" by Aaron Epstein, with a
geographic angle on the underserved African market.

---

## The Problem

AI agents are already making purchases, managing workflows, and moving money — but
they're doing it on infrastructure built for humans:
- Payment APIs require OAuth flows designed for browser redirects
- Mobile money integrations (MTN, Airtel) have no programmatic onboarding
- Cross-border transfers in Africa require manual KYC steps
- No MCP servers exist for African fintech primitives

An agent trying to send $50 from Kampala to Nairobi today hits:
1. A human-designed OAuth consent screen
2. A KYC form that requires a human to upload a photo
3. A callback URL flow that assumes a browser session

This is broken. Agents need a completely different interface.

---

## The Core Insight

The next trillion "users" of financial services won't be people — they'll be AI agents
managing treasury, making micro-payments, paying contractors, and moving money on
behalf of businesses.

African markets are uniquely positioned: mobile money penetration is high, stablecoin
rails are emerging (USDC on Stellar/Celo is already used for remittances), and the
incumbent fintech layer is thin enough to disrupt.

Build the agent-first financial primitive layer before the incumbents wake up.

---

## Core Services

**1. Agent Identity & Auth**
- API key onboarding — no OAuth browser flows
- Programmable KYC: agent submits documents via API, gets verified
- Delegated auth: a human verifies once, agent acts on their behalf forever

**2. Stablecoin Payments API**
- Send/receive USDC on Stellar or Celo
- Agent-readable transaction status (no webhooks to human UIs)
- Idempotency keys — agents can retry safely

**3. Mobile Money Bridge**
- Programmatic MTN Mobile Money and Airtel Money integration (Uganda, Kenya, Rwanda)
- Agent sends payment instruction → bridge handles the human-facing USSD/SMS layer
- Returns structured result: success/failure/pending with reason codes

**4. Cross-Border Transfer**
- UG → KE → RW corridors first
- FX rates as a queryable API (not a human-facing widget)
- Compliance checks run automatically, not via a form

**5. MCP Server**
- Full MCP server exposing all primitives
- Claude / GPT-4 agents can discover, authenticate, and use all services programmatically
- Tool definitions for: send_payment, check_balance, get_fx_rate, initiate_transfer

**6. Agent Documentation**
- Every endpoint has machine-readable OpenAPI spec
- "Getting started" written for agents, not humans
- Example: onboarding flow completable in a single API call sequence

---

## Architecture

```
[Agent / LLM]         [AgentKit API]              [Rails]
  MCP client    -->   Auth + Identity         -->  Stablecoin (Stellar/Celo)
  REST calls          Payment router               MTN MoMo API
  Tool use            FX engine                    Airtel Money API
                      Compliance engine            Flutterwave (fallback)
                      Webhook → structured poll
```

---

## Tech Stack

| Layer | Choice |
|---|---|
| API | Fastify (Node.js) or Go |
| Database | Supabase (Postgres) — transaction ledger |
| Auth | API keys + JWT, no OAuth browser flows |
| Stablecoin | Stellar SDK or Celo SDK |
| Mobile Money | MTN MoMo API, Airtel Money API |
| MCP Server | Custom MCP (TypeScript SDK) |
| Docs | OpenAPI 3.1 + agent-readable markdown |
| Infra | Railway or Render (simple deploy) |

---

## Repo Structure

```
agentkit-africa/
├── CLAUDE.md
├── api/
│   ├── auth/               ← API key management, KYC flow
│   ├── payments/           ← stablecoin send/receive
│   ├── mobile-money/       ← MTN + Airtel bridge
│   ├── fx/                 ← exchange rates
│   └── transfers/          ← cross-border logic
├── mcp/
│   └── server.ts           ← MCP server exposing all tools
├── integrations/
│   ├── stellar.ts          ← Stellar SDK wrapper
│   ├── mtn-momo.ts         ← MTN Mobile Money client
│   └── airtel.ts           ← Airtel Money client
├── compliance/
│   └── kyc.ts              ← programmatic KYC checks
└── docs/
    ├── openapi.yaml        ← machine-readable API spec
    └── agent-quickstart.md ← onboarding written for agents
```

---

## Milestones

### Milestone 1 — Core payments API (Week 1–2)
- API key auth (no OAuth)
- Send/receive USDC on Stellar testnet
- Structured transaction status polling
- Goal: agent sends a payment in 3 API calls

### Milestone 2 — MTN Mobile Money bridge (Week 3–4)
- Programmatic MTN MoMo integration (Uganda sandbox)
- Agent submits payment → bridge executes → returns structured result
- Idempotency + retry handling
- Goal: agent initiates mobile money transfer without human UI

### Milestone 3 — MCP Server (Week 5–6)
- Full MCP server with tool definitions for all primitives
- Test with Claude: "Send 10 USDC to [address]" → executes via MCP
- Goal: Claude Code agent can use AgentKit as a tool

### Milestone 4 — Cross-border + docs (Week 7–8)
- UG → KE corridor (MTN UG → M-Pesa KE)
- FX rate API
- OpenAPI spec + agent quickstart guide
- Goal: agent moves money across borders in one tool call

---

## Why This + Why Now

- Mobile money is already the dominant financial rail in East Africa
- Stablecoin adoption for remittances is growing (USDC on Stellar already used)
- No MCP servers exist for African fintech primitives — first mover advantage
- Builder is based in Kampala — direct market knowledge, existing context on MTN MoMo,
  Stanbic Visa, cross-border payment friction (Nairobi, Kigali trips)

---

## Context

Builder: Peter Ssendegeya — engineer in Kampala, Uganda. Has personal experience with
cross-border payment friction (Uganda → Kenya → Rwanda). Freelances in USD, bills
clients internationally. Understands the pain of moving money across East African
corridors firsthand.

Reference: YC RFS Summer 2026 — "Software for Agents" (Aaron Epstein). Geographic
focus: East Africa financial primitives, agent-first from day one.