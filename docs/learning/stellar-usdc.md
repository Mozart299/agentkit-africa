# Stellar & USDC — Core Concepts

## What is Stellar?

Stellar is a public blockchain designed specifically for payments and asset transfers. Unlike Ethereum (built for smart contracts), Stellar is optimized for fast, cheap, cross-border money movement.

Key facts:
- Transactions settle in 3–5 seconds
- Fees are fractions of a cent (~0.00001 XLM per operation)
- Built-in decentralized exchange (DEX) for asset swaps
- Operated by the Stellar Development Foundation (SDF)

---

## How Stellar Accounts Work

Every participant on Stellar has a **keypair**:
- **Public key** (G...): your address, safe to share. Like a bank account number.
- **Secret key** (S...): signs transactions. Never share this. Like your PIN.

```
Public:  GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN
Secret:  SCZANGBA5QLPZYD33LIRUHEBCJCMCRBAEPWBWRQJBXZQ4BQKMY3HMZE
```

An account must hold a **minimum balance of 1 XLM** to exist on the network. This is Stellar's spam prevention.

---

## The Ledger & Transactions

Stellar maintains a global ledger — a record of every account and asset balance. Every ~5 seconds, the network reaches consensus and closes a new ledger.

A **transaction** is a bundle of up to 100 **operations**. Operations are the atomic actions:
- `payment` — send an asset from A to B
- `create_account` — fund a new account
- `change_trust` — opt in to hold an asset (required before receiving non-XLM assets)
- `manage_sell_offer` — place an order on the DEX

---

## What is USDC on Stellar?

USDC is a stablecoin issued by Circle, pegged 1:1 to the US dollar. On Stellar, it exists as a **custom asset**:

```
Asset code:   USDC
Issuer:       GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN
```

To hold USDC, an account must first establish a **trustline** — explicitly opting in to hold that asset. This is a one-time setup per account.

```
Account A wants to receive USDC:
1. A submits a change_trust operation for USDC
2. Now A can receive USDC payments
3. B submits a payment operation: send 10 USDC → A
4. Done. Settles in ~5 seconds.
```

---

## Sending a Payment — Step by Step

```
1. Load the sender's account (to get sequence number)
2. Build a transaction:
   - Source: sender's public key
   - Operation: payment(destination, asset, amount)
   - Fee: base fee (~100 stroops = 0.00001 XLM)
   - Memo: optional (reference ID, useful for agents)
3. Sign the transaction with sender's secret key
4. Submit to Horizon (Stellar's API layer)
5. Poll transaction status or listen for result
```

---

## Horizon — Stellar's HTTP API

You don't talk to the Stellar network directly. You talk to **Horizon**, a REST API that sits in front of a Stellar node.

Key Horizon endpoints:
```
GET  /accounts/{id}                    — account details + balances
POST /transactions                     — submit a signed transaction
GET  /transactions/{hash}              — transaction status
GET  /accounts/{id}/payments           — payment history
```

Public Horizon (mainnet):  `https://horizon.stellar.org`
Testnet Horizon:           `https://horizon-testnet.stellar.org`

---

## Testnet vs Mainnet

| | Testnet | Mainnet |
|---|---|---|
| Real money | No | Yes |
| Friendbot | Yes (free XLM) | No |
| Reset | Periodically | Never |
| Use for | Development | Production |

**Friendbot** lets you fund a testnet account instantly:
```
GET https://friendbot.stellar.org/?addr=YOUR_PUBLIC_KEY
```

---

## Idempotency on Stellar

Stellar transactions are naturally idempotent via the **sequence number**. Each account has a sequence number that increments with every transaction. If you submit the same signed transaction twice, the second one is rejected (sequence already used).

For agents, the pattern is:
1. Generate a transaction with a specific memo (your idempotency key)
2. If submission fails/times out, check if a tx with that memo already landed
3. If yes → already processed, return the existing result
4. If no → retry

---

## Stellar SDK (JavaScript/TypeScript)

```typescript
import { Keypair, Networks, TransactionBuilder, Asset, Operation, BASE_FEE } from '@stellar/stellar-sdk'
import { Horizon } from '@stellar/stellar-sdk'

const server = new Horizon.Server('https://horizon-testnet.stellar.org')

// Load account
const account = await server.loadAccount(publicKey)

// Build transaction
const tx = new TransactionBuilder(account, {
  fee: BASE_FEE,
  networkPassphrase: Networks.TESTNET,
})
  .addOperation(Operation.payment({
    destination: recipientPublicKey,
    asset: new Asset('USDC', USDC_ISSUER),
    amount: '10.00',
  }))
  .setTimeout(30)
  .build()

// Sign and submit
tx.sign(Keypair.fromSecret(secretKey))
const result = await server.submitTransaction(tx)
```

---

## Key Terms Cheatsheet

| Term | Meaning |
|---|---|
| Keypair | Public + secret key pair that identifies an account |
| Trustline | Permission an account grants to hold a specific asset |
| Horizon | HTTP API layer for submitting/querying Stellar transactions |
| Ledger | Snapshot of all balances, closes every ~5s |
| Sequence number | Per-account counter, prevents replay attacks |
| Stroop | Smallest XLM unit (1 XLM = 10,000,000 stroops) |
| Memo | Optional 28-byte field on a transaction (use for reference IDs) |
| Friendbot | Testnet faucet — gives free XLM for testing |
