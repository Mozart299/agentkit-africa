import { config } from '../config'

// airtel-money-node-sdk reads config from env vars directly
// We set them here before any SDK calls to ensure correct values
process.env.AIRTEL_API_BASE_URL = config.airtel.baseUrl
process.env.CLIENT_ID = config.airtel.clientId
process.env.CLIENT_SECRET = config.airtel.clientSecret
process.env.GRANT_TYPE = 'client_credentials'
process.env.COUNTRY = config.airtel.country
process.env.CURRENCY = config.airtel.currency
process.env.AIRTEL_API_VERSION = '1'
process.env.DEFAULT_MAX_RETRIES = '5'
process.env.DEFAULT_POLLING_INTERVAL_MS = '3000'
process.env.POLLING_TIMEOUT = '60000'

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { initiateAirtelPayment, pollPaymentStatus } = require('airtel-money-node-sdk')

export type AirtelResult =
  | { status: 'success'; transactionId: string }
  | { status: 'pending'; transactionId: string }
  | { status: 'failed'; reason: string; retryable: boolean }

export async function sendAirtelPayment(params: {
  amount: string
  recipientPhone: string
  reference: string
}): Promise<AirtelResult> {
  const { amount, recipientPhone, reference } = params

  try {
    const result = await initiateAirtelPayment(amount, recipientPhone, reference)

    if (result.status === 'SUCCESS') {
      return { status: 'success', transactionId: result.data?.transaction?.id ?? reference }
    }

    return { status: 'failed', reason: result.data?.message ?? 'initiation_failed', retryable: false }
  } catch (err: any) {
    return { status: 'failed', reason: err?.message ?? 'network_error', retryable: true }
  }
}

export async function checkAirtelStatus(transactionId: string): Promise<AirtelResult> {
  try {
    const result = await pollPaymentStatus(transactionId)

    if (result.status === 'SUCCESS') return { status: 'success', transactionId }
    if (result.status === 'FAILED') return { status: 'failed', reason: result.message ?? 'failed', retryable: false }

    return { status: 'pending', transactionId }
  } catch (err: any) {
    return { status: 'failed', reason: err?.message ?? 'status_check_failed', retryable: false }
  }
}
