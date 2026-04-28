import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { validateApiKey } from '../api/auth/service'
import { getKycStatus } from '../compliance/kyc'
import { initiatePayment, getPayment, getBalance } from '../api/payments/service'
import { initiateMoMoTransfer, getMoMoTransfer } from '../api/mobile-money/service'
import { getRate } from '../integrations/fx'
import { initiateTransfer, getTransfer } from '../api/transfers/service'

// The MCP server is a trusted client — it validates the API key once at startup
// and then acts on behalf of that agent for all tool calls.
async function buildMcpServer() {
  const apiKey = process.env.AGENTKIT_API_KEY
  if (!apiKey) throw new Error('AGENTKIT_API_KEY env var is required to start the MCP server')

  const identity = await validateApiKey(apiKey)
  if (!identity) throw new Error('Invalid AGENTKIT_API_KEY')

  const { agentId } = identity

  const server = new McpServer({
    name: 'agentkit-africa',
    version: '1.0.0',
  })

  // ─── Tool: get_balance ───────────────────────────────────────────────────
  server.registerTool(
    'get_balance',
    {
      description: 'Get the current USDC balance of the AgentKit wallet on Stellar testnet.',
      inputSchema: z.object({}),
    },
    async () => {
      const balance = await getBalance()
      if (balance === null) {
        return { content: [{ type: 'text', text: JSON.stringify({ error: 'stellar_account_not_found' }) }] }
      }
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({ asset: 'USDC', network: 'testnet', balance }),
        }],
      }
    }
  )

  // ─── Tool: send_usdc ─────────────────────────────────────────────────────
  server.registerTool(
    'send_usdc',
    {
      description: 'Send USDC to a Stellar wallet address. Always provide a unique idempotency_key so the payment can be safely retried.',
      inputSchema: z.object({
        destination: z.string().describe('Recipient Stellar public key (starts with G, 56 chars)'),
        amount: z.string().describe('Amount of USDC to send, e.g. "10.00"'),
        idempotency_key: z.string().describe('Unique key for this payment — use the same key to safely retry'),
        memo: z.string().optional().describe('Optional memo (max 28 chars)'),
      }),
    },
    async ({ destination, amount, idempotency_key, memo }) => {
      const result = await initiatePayment({ agentId, destination, amount, idempotencyKey: idempotency_key, memo })
      return { content: [{ type: 'text', text: JSON.stringify(result) }] }
    }
  )

  // ─── Tool: get_payment_status ─────────────────────────────────────────────
  server.registerTool(
    'get_payment_status',
    {
      description: 'Check the status of a USDC payment by its payment ID. Returns status, txHash, and settlement time.',
      inputSchema: z.object({
        payment_id: z.string().describe('The payment ID returned by send_usdc'),
      }),
    },
    async ({ payment_id }) => {
      const payment = await getPayment({ agentId, paymentId: payment_id })
      if (!payment) {
        return { content: [{ type: 'text', text: JSON.stringify({ error: 'payment_not_found' }) }] }
      }
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            id: payment.id,
            status: payment.status,
            destination: payment.destination,
            amount: payment.amount,
            asset: payment.asset,
            txHash: payment.tx_hash,
            settledAt: payment.settled_at,
            error: payment.error,
          }),
        }],
      }
    }
  )

  // ─── Tool: send_mobile_money ──────────────────────────────────────────────
  server.registerTool(
    'send_mobile_money',
    {
      description: 'Send money to an MTN Mobile Money wallet in Uganda, Kenya, or Rwanda. Returns a transfer ID — use get_transfer_status to poll for completion.',
      inputSchema: z.object({
        recipient_phone: z.string().describe('Recipient phone in MSISDN format, e.g. 256771234567 (no + prefix)'),
        amount: z.string().describe('Amount to send, e.g. "5000"'),
        currency: z.enum(['UGX', 'KES', 'RWF', 'GHS', 'EUR']).describe('Currency code matching the recipient country'),
        provider: z.enum(['mtn', 'airtel']).default('mtn').describe('Mobile money provider — mtn or airtel'),
        idempotency_key: z.string().describe('Unique key for this transfer — use the same key to safely retry'),
        note: z.string().optional().describe('Optional note to recipient (max 100 chars)'),
      }),
    },
    async ({ recipient_phone, amount, currency, provider, idempotency_key, note }) => {
      const result = await initiateMoMoTransfer({
        agentId,
        recipientPhone: recipient_phone,
        amount,
        currency,
        provider,
        idempotencyKey: idempotency_key,
        note,
      })
      return { content: [{ type: 'text', text: JSON.stringify(result) }] }
    }
  )

  // ─── Tool: get_transfer_status ────────────────────────────────────────────
  server.registerTool(
    'get_transfer_status',
    {
      description: 'Check the status of a mobile money transfer. Poll this after send_mobile_money until status is "success" or "failed".',
      inputSchema: z.object({
        transfer_id: z.string().describe('The transfer ID returned by send_mobile_money'),
      }),
    },
    async ({ transfer_id }) => {
      const transfer = await getMoMoTransfer({ agentId, transferId: transfer_id })
      if (!transfer) {
        return { content: [{ type: 'text', text: JSON.stringify({ error: 'transfer_not_found' }) }] }
      }
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            id: transfer.id,
            status: transfer.status,
            recipientPhone: transfer.recipient_phone,
            amount: transfer.amount,
            currency: transfer.currency,
            transactionId: transfer.mtn_transaction_id,
            settledAt: transfer.settled_at,
            error: transfer.error,
          }),
        }],
      }
    }
  )

  // ─── Tool: get_fx_rate ───────────────────────────────────────────────────
  server.registerTool(
    'get_fx_rate',
    {
      description: 'Get the current exchange rate between two currencies. Supports USD, UGX, KES, RWF, GHS, EUR, USDC.',
      inputSchema: z.object({
        from: z.string().describe('Source currency code, e.g. "USD"'),
        to: z.string().describe('Destination currency code, e.g. "UGX"'),
      }),
    },
    async ({ from, to }) => {
      const normalizedFrom = from.toUpperCase() === 'USDC' ? 'USD' : from.toUpperCase()
      const normalizedTo = to.toUpperCase() === 'USDC' ? 'USD' : to.toUpperCase()
      const rate = await getRate(normalizedFrom, normalizedTo)

      if (!rate) {
        return { content: [{ type: 'text', text: JSON.stringify({ error: 'rate_not_found' }) }] }
      }

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            from: from.toUpperCase(),
            to: to.toUpperCase(),
            rate: rate.rate,
            timestamp: rate.timestamp,
            validUntil: new Date(rate.validUntilMs).toISOString(),
          }),
        }],
      }
    }
  )

  // ─── Tool: initiate_transfer ──────────────────────────────────────────────
  server.registerTool(
    'initiate_transfer',
    {
      description: 'Send a cross-border transfer across East African corridors. Specify the amount in USD — the system handles FX and routing. Poll get_transfer_status for completion.',
      inputSchema: z.object({
        corridor: z.enum(['UG_KE', 'UG_RW', 'KE_UG', 'KE_RW']).describe('Transfer corridor, e.g. "UG_KE" for Uganda → Kenya'),
        amount_usd: z.string().describe('Amount in USD to send, e.g. "10.00"'),
        recipient_address: z.string().describe('Stellar address or phone number (MSISDN) of the recipient'),
        idempotency_key: z.string().describe('Unique key for this transfer — use the same key to safely retry'),
        note: z.string().optional().describe('Optional note (max 100 chars)'),
      }),
    },
    async ({ corridor, amount_usd, recipient_address, idempotency_key, note }) => {
      const result = await initiateTransfer({
        agentId,
        corridor: corridor as any,
        amountUsd: amount_usd,
        recipientAddress: recipient_address,
        idempotencyKey: idempotency_key,
        note,
      })
      return { content: [{ type: 'text', text: JSON.stringify(result) }] }
    }
  )

  // ─── Tool: get_cross_border_status ───────────────────────────────────────
  server.registerTool(
    'get_cross_border_status',
    {
      description: 'Check the status of a cross-border transfer by its transfer ID.',
      inputSchema: z.object({
        transfer_id: z.string().describe('The transfer ID returned by initiate_transfer'),
      }),
    },
    async ({ transfer_id }) => {
      const transfer = await getTransfer({ agentId, transferId: transfer_id })
      if (!transfer) {
        return { content: [{ type: 'text', text: JSON.stringify({ error: 'transfer_not_found' }) }] }
      }
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            id: transfer.id,
            status: transfer.status,
            corridor: transfer.corridor,
            amountUsd: transfer.amount_usd,
            destAmount: transfer.dest_amount,
            destCurrency: transfer.dest_currency,
            fxRate: transfer.fx_rate,
            settledAt: transfer.settled_at,
            error: transfer.error,
          }),
        }],
      }
    }
  )

  // ─── Tool: check_kyc_status ──────────────────────────────────────────────
  server.registerTool(
    'check_kyc_status',
    {
      description: 'Check the KYC verification status of this agent. Returns: not_submitted, under_review, approved, or rejected.',
      inputSchema: z.object({}),
    },
    async () => {
      const status = await getKycStatus(agentId)
      return {
        content: [{
          type: 'text',
          text: JSON.stringify(status ?? { status: 'not_submitted' }),
        }],
      }
    }
  )

  return server
}

async function main() {
  const server = await buildMcpServer()
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error('AgentKit Africa MCP server running on stdio')
}

main().catch((err) => {
  console.error('MCP server error:', err)
  process.exit(1)
})
