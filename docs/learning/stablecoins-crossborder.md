# Stablecoins & Cross-Border Settlements — Core Concepts

## What is a Stablecoin?

A stablecoin is a cryptocurrency pegged to a stable asset — usually the US dollar. Unlike Bitcoin or Ethereum, the price doesn't fluctuate wildly. $1 of USDC is always worth ~$1.

Why stablecoins for payments?
- Settlement in seconds, not days (vs SWIFT wire: 1–5 business days)
- Works 24/7, no banking hours
- Programmable — agents can send them via API
- No correspondent bank fees
- Borderless — same process whether you're paying someone in Kampala or Toronto

---

## The Major Stablecoins

| Stablecoin | Issuer | Backing | Best on |
|---|---|---|---|
| **USDC** | Circle | USD reserves (audited) | Stellar, Ethereum, Celo |
| **USDT** | Tether | USD reserves (disputed) | Ethereum, Tron |
| **EURC** | Circle | EUR reserves | Stellar, Ethereum |

**AgentKit Africa uses USDC on Stellar** — best combo for low-cost, fast cross-border payments.

---

## How Cross-Border Settlement Works (Today, Without Crypto)

To understand why stablecoins matter, first understand how traditional cross-border payments work:

```
Peter (Kampala, UGX) wants to pay Maria (Nairobi, KES)

Traditional SWIFT route:
  Stanbic Uganda → correspondent bank (e.g. Citi NYC) → KCB Kenya
  - Takes 1–5 business days
  - 3–7% in fees across the chain
  - Every bank in the chain takes a cut
  - Fails if any bank in the chain is offline

MTN Uganda → M-Pesa Kenya (current best option):
  - MTN and Safaricom have a bilateral agreement
  - Goes through a settlement layer (usually daily batch)
  - Faster (minutes to hours) but still bilateral agreements required for every corridor
```

The more corridors you want to support, the more bilateral agreements you need.

---

## How Stablecoins Fix This

```
Peter (Kampala, UGX) → [FX: UGX to USDC] → send USDC on Stellar → [FX: USDC to KES] → Maria (Nairobi, KES)

Steps:
1. Peter's UGX is converted to USDC (via local exchange or liquidity provider)
2. USDC is sent on Stellar — settles in 5 seconds, costs $0.000001
3. Maria receives USDC
4. USDC is converted to KES and deposited to M-Pesa or bank account

Total time: minutes (vs days)
Total cost: 0.5–2% (vs 3–7%)
Required: no bilateral agreements — just two local on/off ramps
```

USDC on Stellar is the **neutral middle layer**. You only need local conversion on each end.

---

## The On-Ramp / Off-Ramp Problem

Stablecoins are great for the middle of the transfer. The hard parts are:

**On-ramp** — converting local currency (UGX) into USDC:
- Requires a local exchange or liquidity provider
- In Uganda: Yellow Card, Bitfinex (limited), OTC desks
- Regulatory gray area in some markets

**Off-ramp** — converting USDC back to local currency (KES, M-Pesa):
- Same challenge on the other side
- Partners: Yellow Card, Kotani Pay, BitPesa/AZA Finance

For AgentKit Africa's first version:
- Skip the on/off ramp for now
- Assume the agent already holds USDC (funded testnet account)
- Focus on the USDC → USDC transfer layer first
- Add fiat on/off ramps in a later milestone

---

## FX Rates — How Agents Need Them

Humans read FX rates on a widget. Agents need them as structured data:

```
Human UI: "1 USD = 3,650 UGX" displayed on a page

Agent-readable:
GET /fx/rate?from=USD&to=UGX
{
  "from": "USD",
  "to": "UGX",
  "rate": 3650.42,
  "mid": 3650.42,
  "buy": 3638.00,
  "sell": 3662.00,
  "timestamp": "2026-04-28T10:30:00Z",
  "validUntil": "2026-04-28T10:35:00Z"   ← agents know when to refresh
}
```

Rate sources for East Africa:
- **ExchangeRate-API** or **Open Exchange Rates** for mid-market rates
- **Local exchange quotes** for actual executable rates (Yellow Card API)
- Always include `validUntil` — FX rates expire, and agents need to know when to re-query

---

## Stellar's Built-in FX (Path Payments)

Stellar has a built-in DEX where you can swap assets. This enables **path payments**:

```
Send 10 USDC, recipient gets equivalent KES-pegged asset — all in one transaction.

Path payment:
  Source asset: USDC
  Destination asset: KSHS (KES stablecoin on Stellar)
  Stellar finds the best swap path automatically
  Settles atomically in one transaction
```

This is powerful but requires liquidity in the Stellar DEX for the asset pairs you want. For now, we handle FX externally and send USDC directly.

---

## UG → KE → RW Corridor Strategy

### Phase 1 (current): USDC-only
```
Agent holds USDC on Stellar → Agent sends USDC to recipient's Stellar address
No FX, no fiat conversion. Pure crypto transfer.
```

### Phase 2: Mobile money off-ramp
```
Agent holds USDC → Send to AgentKit bridge wallet → Bridge converts to KES → Bridge sends via M-Pesa
```

### Phase 3: Full corridor
```
Agent sends instruction (amount, corridor, recipient phone) → 
AgentKit handles: FX quote → USDC transfer → local off-ramp → mobile money delivery
```

---

## Compliance in Cross-Border Payments

Every cross-border payment touches regulations:

**FATF Travel Rule**: For transfers above a threshold ($1,000 typically), you must pass sender/recipient info along with the payment.

**KYC/AML**: Know Your Customer + Anti-Money Laundering. You must verify who's sending money and flag suspicious patterns.

**For AgentKit Africa:**
- Agents submit KYC once via API (business registration, owner ID)
- System assigns a verified status + limits
- Compliance checks run automatically on each transfer
- Transactions above limits get flagged for review

The goal: agents never touch a form. KYC is a one-time API call sequence.

---

## Key Terms Cheatsheet

| Term | Meaning |
|---|---|
| Stablecoin | Cryptocurrency pegged to a stable asset (e.g. USD) |
| USDC | USD Coin — dollar-backed stablecoin issued by Circle |
| On-ramp | Converting local fiat currency into crypto |
| Off-ramp | Converting crypto back into local fiat currency |
| Corridor | A specific source→destination country pair (e.g. UG→KE) |
| Path payment | Stellar feature: swap assets atomically in one transaction |
| FX rate | Exchange rate between two currencies |
| Mid-market rate | The midpoint between buy and sell rates (no bank markup) |
| Travel Rule | FATF regulation requiring sender/recipient info on large transfers |
| KYC | Know Your Customer — identity verification requirement |
| AML | Anti-Money Laundering — monitoring for suspicious transactions |
