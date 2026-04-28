import 'dotenv/config'

function required(key: string): string {
  const val = process.env[key]
  if (!val) throw new Error(`Missing required env var: ${key}`)
  return val
}

export const config = {
  port: parseInt(process.env.PORT ?? '3000'),
  nodeEnv: process.env.NODE_ENV ?? 'development',

  supabase: {
    url: required('SUPABASE_URL'),
    serviceKey: required('SUPABASE_SERVICE_KEY'),
  },

  stellar: {
    network: (process.env.STELLAR_NETWORK ?? 'testnet') as 'testnet' | 'mainnet',
    horizonUrl: process.env.STELLAR_HORIZON_URL ?? 'https://horizon-testnet.stellar.org',
    masterPublicKey: required('STELLAR_MASTER_PUBLIC_KEY'),
    masterSecretKey: required('STELLAR_MASTER_SECRET_KEY'),
  },

  mtnMomo: {
    callbackHost: required('MTN_CALLBACK_HOST'),
    userId: required('MTN_USER_ID'),
    userSecret: required('MTN_USER_SECRET'),
    primaryKey: required('MTN_PRIMARY_KEY'),
  },

  airtel: {
    baseUrl: process.env.AIRTEL_BASE_URL ?? 'https://openapiuat.airtel.africa',
    clientId: required('AIRTEL_CLIENT_ID'),
    clientSecret: required('AIRTEL_CLIENT_SECRET'),
    country: process.env.AIRTEL_COUNTRY ?? 'UG',
    currency: process.env.AIRTEL_CURRENCY ?? 'UGX',
  },

  apiKeyPrefix: process.env.API_KEY_PREFIX ?? 'ak',
}
