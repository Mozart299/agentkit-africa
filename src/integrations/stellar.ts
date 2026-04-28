import {
  Keypair,
  Networks,
  TransactionBuilder,
  Asset,
  Operation,
  BASE_FEE,
  Horizon,
} from '@stellar/stellar-sdk'
import { config } from '../config'

const USDC_TESTNET_ISSUER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'
const USDC_MAINNET_ISSUER = 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN'

const NETWORK_PASSPHRASE =
  config.stellar.network === 'mainnet' ? Networks.PUBLIC : Networks.TESTNET

const USDC_ISSUER =
  config.stellar.network === 'mainnet' ? USDC_MAINNET_ISSUER : USDC_TESTNET_ISSUER

export const USDC = new Asset('USDC', USDC_ISSUER)

export const server = new Horizon.Server(config.stellar.horizonUrl)

export type PaymentResult =
  | { status: 'success'; txHash: string; ledger: number; createdAt: string }
  | { status: 'failed'; error: string }

export async function sendUsdc(params: {
  destination: string
  amount: string
  idempotencyKey: string
  memo?: string
}): Promise<PaymentResult> {
  const { destination, amount, idempotencyKey, memo } = params

  try {
    const sourceKeypair = Keypair.fromSecret(config.stellar.masterSecretKey)
    const sourceAccount = await server.loadAccount(config.stellar.masterPublicKey)

    // Check if destination has USDC trustline
    let destAccount
    try {
      destAccount = await server.loadAccount(destination)
    } catch {
      return { status: 'failed', error: 'destination_account_not_found' }
    }

    const hasTrustline = destAccount.balances.some(
      (b) => b.asset_type !== 'native' && (b as any).asset_code === 'USDC' && (b as any).asset_issuer === USDC_ISSUER
    )
    if (!hasTrustline) {
      return { status: 'failed', error: 'destination_has_no_usdc_trustline' }
    }

    const txBuilder = new TransactionBuilder(sourceAccount, {
      fee: BASE_FEE,
      networkPassphrase: NETWORK_PASSPHRASE,
    }).addOperation(
      Operation.payment({
        destination,
        asset: USDC,
        amount,
      })
    )

    if (memo) {
      txBuilder.addMemo({ value: memo.slice(0, 28), type: 'text' } as any)
    }

    const tx = txBuilder.setTimeout(30).build()
    tx.sign(sourceKeypair)

    const result = await server.submitTransaction(tx)

    return {
      status: 'success',
      txHash: result.hash,
      ledger: result.ledger,
      createdAt: new Date().toISOString(),
    }
  } catch (err: any) {
    const detail = err?.response?.data?.extras?.result_codes
    return {
      status: 'failed',
      error: detail ? JSON.stringify(detail) : String(err?.message ?? err),
    }
  }
}

export async function getUsdcBalance(publicKey: string): Promise<string | null> {
  try {
    const account = await server.loadAccount(publicKey)
    const usdcBalance = account.balances.find(
      (b) => b.asset_type !== 'native' && (b as any).asset_code === 'USDC' && (b as any).asset_issuer === USDC_ISSUER
    )
    return usdcBalance ? usdcBalance.balance : '0'
  } catch {
    return null
  }
}

export async function ensureUsdcTrustline(secretKey: string): Promise<void> {
  const keypair = Keypair.fromSecret(secretKey)
  const account = await server.loadAccount(keypair.publicKey())

  const hasTrustline = account.balances.some(
    (b) => b.asset_type !== 'native' && (b as any).asset_code === 'USDC'
  )
  if (hasTrustline) return

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(Operation.changeTrust({ asset: USDC }))
    .setTimeout(30)
    .build()

  tx.sign(keypair)
  await server.submitTransaction(tx)
}
