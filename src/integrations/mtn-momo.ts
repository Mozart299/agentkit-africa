import momo, { PayerType } from 'mtn-momo'
import { config } from '../config'

const { Disbursements } = momo.create({ callbackHost: config.mtnMomo.callbackHost })

const disbursements = Disbursements({
  userSecret: config.mtnMomo.userSecret,
  userId: config.mtnMomo.userId,
  primaryKey: config.mtnMomo.primaryKey,
})

export type DisbursementResult =
  | { status: 'success'; transactionId: string }
  | { status: 'pending'; transactionId: string }
  | { status: 'failed'; reason: string; retryable: boolean }

export async function sendMoMoPayment(params: {
  amount: string
  currency: string
  recipientPhone: string
  externalId: string
  payerMessage?: string
  payeeNote?: string
}): Promise<DisbursementResult> {
  const { amount, currency, recipientPhone, externalId, payerMessage, payeeNote } = params

  try {
    const transactionId = await disbursements.transfer({
      amount,
      currency,
      externalId,
      payee: {
        partyIdType: PayerType.MSISDN,
        partyId: recipientPhone,
      },
      payerMessage: payerMessage ?? 'AgentKit payment',
      payeeNote: payeeNote ?? externalId,
    })

    return { status: 'pending', transactionId }
  } catch (err: any) {
    return {
      status: 'failed',
      reason: err?.message ?? 'transfer_initiation_failed',
      retryable: false,
    }
  }
}

export async function checkMoMoStatus(transactionId: string): Promise<DisbursementResult> {
  try {
    const tx = await disbursements.getTransaction(transactionId)

    if ((tx as any).status === 'SUCCESSFUL') {
      return { status: 'success', transactionId }
    }

    if ((tx as any).status === 'FAILED') {
      return {
        status: 'failed',
        reason: (tx as any).reason ?? 'unknown',
        retryable: (tx as any).reason === 'INTERNAL_PROCESSING_ERROR',
      }
    }

    return { status: 'pending', transactionId }
  } catch (err: any) {
    return { status: 'failed', reason: err?.message ?? 'status_check_failed', retryable: false }
  }
}

export async function getMoMoBalance(): Promise<{ balance: string; currency: string } | null> {
  try {
    const balance = await disbursements.getBalance()
    return { balance: (balance as any).availableBalance, currency: (balance as any).currency }
  } catch {
    return null
  }
}

export async function isPhoneActive(phone: string): Promise<boolean> {
  try {
    return await disbursements.isPayerActive(phone)
  } catch {
    return false
  }
}
