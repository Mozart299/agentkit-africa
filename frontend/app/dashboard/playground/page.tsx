'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Play, Copy, Check } from 'lucide-react'

type Tool = {
  id: string
  label: string
  description: string
  method: string
  path: string
  fields: { name: string; label: string; placeholder: string; required?: boolean }[]
}

type PlaygroundResult = {
  status?: number
  data?: unknown
  error?: string
}

const TOOLS: Tool[] = [
  {
    id: 'get_balance',
    label: 'Get Balance',
    description: 'Check your USDC wallet balance',
    method: 'GET',
    path: '/balance',
    fields: [],
  },
  {
    id: 'send_usdc',
    label: 'Send USDC',
    description: 'Send USDC to a Stellar address',
    method: 'POST',
    path: '/payments/send',
    fields: [
      { name: 'destination', label: 'Destination (Stellar address)', placeholder: 'G...', required: true },
      { name: 'amount', label: 'Amount (USDC)', placeholder: '10.00', required: true },
      { name: 'idempotency_key', label: 'Idempotency Key', placeholder: 'inv-001', required: true },
      { name: 'memo', label: 'Memo (optional)', placeholder: 'Payment for services' },
    ],
  },
  {
    id: 'send_mobile_money',
    label: 'Send Mobile Money',
    description: 'Send MTN MoMo to a phone number',
    method: 'POST',
    path: '/mobile-money/send',
    fields: [
      { name: 'recipient_phone', label: 'Phone (MSISDN)', placeholder: '256771234567', required: true },
      { name: 'amount', label: 'Amount', placeholder: '5000', required: true },
      { name: 'currency', label: 'Currency', placeholder: 'UGX', required: true },
      { name: 'idempotency_key', label: 'Idempotency Key', placeholder: 'momo-001', required: true },
      { name: 'note', label: 'Note (optional)', placeholder: 'Payment' },
    ],
  },
  {
    id: 'get_fx_rate',
    label: 'Get FX Rate',
    description: 'Get exchange rate between currencies',
    method: 'GET',
    path: '/fx/rate',
    fields: [
      { name: 'from', label: 'From Currency', placeholder: 'USD', required: true },
      { name: 'to', label: 'To Currency', placeholder: 'UGX', required: true },
    ],
  },
  {
    id: 'initiate_transfer',
    label: 'Cross-Border Transfer',
    description: 'Send money across East African corridors',
    method: 'POST',
    path: '/transfers',
    fields: [
      { name: 'corridor', label: 'Corridor', placeholder: 'UG_KE', required: true },
      { name: 'amount_usd', label: 'Amount (USD)', placeholder: '10.00', required: true },
      { name: 'recipient_address', label: 'Recipient Address', placeholder: 'G... or phone', required: true },
      { name: 'idempotency_key', label: 'Idempotency Key', placeholder: 'xborder-001', required: true },
    ],
  },
]

export default function PlaygroundPage() {
  const [selectedTool, setSelectedTool] = useState<Tool>(TOOLS[0])
  const [fields, setFields] = useState<Record<string, string>>({})
  const [result, setResult] = useState<PlaygroundResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [latencyMs, setLatencyMs] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)

  function handleToolChange(id: string) {
    const tool = TOOLS.find((t) => t.id === id)!
    setSelectedTool(tool)
    setFields({})
    setResult(null)
    setLatencyMs(null)
  }

  async function handleRun() {
    setLoading(true)
    setResult(null)
    const start = Date.now()

    try {
      let url = `/api/proxy/tool?path=${encodeURIComponent(selectedTool.path)}&method=${selectedTool.method}`

      if (selectedTool.method === 'GET') {
        const params = new URLSearchParams(Object.entries(fields).filter(([, v]) => v))
        if (params.size) url += `&${params}`
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: selectedTool.method !== 'GET' ? fields : undefined }),
      })

      const data = await res.json()
      setResult({ status: res.status, data })
      setLatencyMs(Date.now() - start)
    } catch (err: unknown) {
      setResult({ error: err instanceof Error ? err.message : 'request_failed' })
    } finally {
      setLoading(false)
    }
  }

  function generateCode() {
    const body = selectedTool.method !== 'GET' ? JSON.stringify(fields, null, 2) : null
    const qs = selectedTool.method === 'GET'
      ? '?' + new URLSearchParams(Object.entries(fields).filter(([, v]) => v)).toString()
      : ''

    return `fetch('${selectedTool.path}${qs}', {
  method: '${selectedTool.method}',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer YOUR_API_KEY',
  },${body ? `\n  body: JSON.stringify(${body}),` : ''}
})`
  }

  async function copyCode() {
    await navigator.clipboard.writeText(generateCode())
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Agent Playground</h1>
        <p className="text-muted-foreground text-sm mt-1">Test any API tool interactively against the sandbox</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Tool selector + params */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Select Tool</CardTitle>
            </CardHeader>
            <CardContent>
              <Select value={selectedTool.id} onValueChange={handleToolChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TOOLS.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      <span className="font-medium">{t.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground mt-2">{selectedTool.description}</p>
              <div className="flex gap-2 mt-2">
                <Badge variant="outline">{selectedTool.method}</Badge>
                <code className="text-xs bg-muted px-2 py-0.5 rounded">{selectedTool.path}</code>
              </div>
            </CardContent>
          </Card>

          {selectedTool.fields.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Parameters</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {selectedTool.fields.map((f) => (
                  <div key={f.name} className="space-y-1">
                    <Label htmlFor={f.name} className="text-xs">
                      {f.label} {f.required && <span className="text-destructive">*</span>}
                    </Label>
                    <Input
                      id={f.name}
                      placeholder={f.placeholder}
                      value={fields[f.name] ?? ''}
                      onChange={(e) => setFields((prev) => ({ ...prev, [f.name]: e.target.value }))}
                    />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Button className="w-full" onClick={handleRun} disabled={loading}>
            <Play className="h-4 w-4 mr-2" />
            {loading ? 'Running…' : 'Run'}
          </Button>
        </div>

        {/* Right: Result + code */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">Result</CardTitle>
                {latencyMs && <CardDescription>{latencyMs}ms</CardDescription>}
              </div>
              {result && (
                <Badge variant={typeof result.status === 'number' && result.status >= 400 ? 'destructive' : 'default'}>
                  {result.status ?? 'Error'}
                </Badge>
              )}
            </CardHeader>
            <CardContent>
              <Textarea
                readOnly
                className="font-mono text-xs min-h-40 resize-none"
                value={result ? JSON.stringify(result.data ?? result, null, 2) : 'Run a tool to see the result…'}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base">Copy as Code</CardTitle>
              <Button variant="ghost" size="sm" onClick={copyCode}>
                {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
              </Button>
            </CardHeader>
            <CardContent>
              <pre className="text-xs bg-muted p-3 rounded-md overflow-x-auto whitespace-pre-wrap">
                {generateCode()}
              </pre>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
