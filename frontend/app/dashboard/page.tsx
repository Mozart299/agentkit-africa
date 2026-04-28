import { getApiKey } from '@/lib/auth'
import { getBalance } from '@/lib/api'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ApiKeyDisplay } from '@/components/api-key-display'
import { Wallet, Network, Activity, ArrowLeftRight, Smartphone, TrendingUp } from 'lucide-react'

async function getUsage(apiKey: string) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000'}/usage`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    next: { revalidate: 60 },
  })
  if (!res.ok) return null
  return res.json()
}

export default async function DashboardPage() {
  const apiKey = await getApiKey()
  const [balance, usage] = await Promise.all([
    apiKey ? getBalance(apiKey).catch(() => null) : null,
    apiKey ? getUsage(apiKey).catch(() => null) : null,
  ])

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Overview</h1>
        <p className="text-muted-foreground text-sm mt-1">Your AgentKit Africa developer dashboard</p>
      </div>

      {/* Balance + Network */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">USDC Balance</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{balance ? `${balance.balance} USDC` : '—'}</div>
            <p className="text-xs text-muted-foreground mt-1">Stellar testnet wallet</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Network</CardTitle>
            <Network className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Badge variant="secondary">Testnet</Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Switch to mainnet after KYC approval</p>
          </CardContent>
        </Card>
      </div>

      {/* Usage metrics */}
      <div>
        <h2 className="text-base font-semibold mb-3">Last 30 Days</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Requests</CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{usage?.last30Days?.requests ?? '—'}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">USDC Payments</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{usage?.last30Days?.payments ?? '—'}</div>
              <p className="text-xs text-muted-foreground mt-1">{usage?.volume?.usdcSent ?? '0'} USDC sent total</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Mobile Money</CardTitle>
              <Smartphone className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{usage?.last30Days?.momoTransfers ?? '—'}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Cross-Border</CardTitle>
              <ArrowLeftRight className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{usage?.last30Days?.crossBorderTransfers ?? '—'}</div>
              <p className="text-xs text-muted-foreground mt-1">Error rate: {usage?.errorRate ?? '—'}</p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* API Key */}
      <Card>
        <CardHeader>
          <CardTitle>API Key</CardTitle>
          <CardDescription>Use this key to authenticate all API and MCP requests.</CardDescription>
        </CardHeader>
        <CardContent>
          <ApiKeyDisplay apiKey={apiKey ?? ''} />
        </CardContent>
      </Card>

      {/* Quick start */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Start</CardTitle>
          <CardDescription>Send your first payment in 2 API calls</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-md bg-muted p-4 font-mono text-xs space-y-3">
            <div>
              <p className="text-muted-foreground mb-1"># 1. Send USDC</p>
              <p>POST /payments/send</p>
              <p className="text-muted-foreground">{`{ "destination": "G...", "amount": "10.00", "idempotency_key": "inv-001" }`}</p>
            </div>
            <div>
              <p className="text-muted-foreground mb-1"># 2. Check status</p>
              <p>GET /payments/:id</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            See <code className="bg-muted px-1 rounded">docs/agent-quickstart.md</code> for the full guide.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
