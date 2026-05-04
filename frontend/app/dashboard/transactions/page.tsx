'use client'

import { useEffect, useState, useCallback } from 'react'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

type Status = 'all' | 'success' | 'pending' | 'failed'
type TransactionTab = 'usdc' | 'momo'

type TransactionRow = {
  id: string
  status: string
  destination?: string
  amount?: string
  currency?: string
  tx_hash?: string | null
  provider?: string | null
  recipient_phone?: string
  mtn_transaction_id?: string | null
  created_at?: string
}

type TransactionColumn = {
  key: keyof TransactionRow
  label: string
  render: (value: TransactionRow[keyof TransactionRow], row: TransactionRow) => React.ReactNode
}

const statusVariant: Record<string, 'default' | 'secondary' | 'destructive'> = {
  success: 'default',
  pending: 'secondary',
  failed: 'destructive',
}

function StatusBadge({ status }: { status: string }) {
  return <Badge variant={statusVariant[status] ?? 'secondary'}>{status}</Badge>
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('en-UG', { dateStyle: 'medium', timeStyle: 'short' })
}

function compact(value: TransactionRow[keyof TransactionRow], start = 8, end = 4) {
  const text = String(value ?? '')
  if (!text) return '-'
  if (text.length <= start + end) return text
  return `${text.slice(0, start)}...${end > 0 ? text.slice(-end) : ''}`
}

function useTransactions(tab: TransactionTab, status: Status) {
  const [data, setData] = useState<TransactionRow[]>([])
  const [loading, setLoading] = useState(true)

  const fetchTransactions = useCallback(async () => {
    const endpoint = tab === 'usdc' ? '/api/proxy/payments' : '/api/proxy/mobile-money'
    try {
      const res = await fetch(endpoint)
      const rows = await res.json() as TransactionRow[]
      setData(status === 'all' ? rows : rows.filter((row) => row.status === status))
    } catch {
      setData([])
    } finally {
      setLoading(false)
    }
  }, [tab, status])

  useEffect(() => {
    const timeout = window.setTimeout(() => void fetchTransactions(), 0)
    const interval = window.setInterval(() => void fetchTransactions(), 10_000)
    return () => {
      window.clearTimeout(timeout)
      window.clearInterval(interval)
    }
  }, [fetchTransactions])

  return { data, loading }
}

export default function TransactionsPage() {
  const [tab, setTab] = useState<TransactionTab>('usdc')
  const [status, setStatus] = useState<Status>('all')
  const { data, loading } = useTransactions(tab, status)

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Transactions</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Live — updates automatically
          </p>
        </div>
        <Select value={status} onValueChange={(v) => setStatus(v as Status)}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="success">Success</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Tabs value={tab} onValueChange={(value) => setTab(value as TransactionTab)}>
        <TabsList>
          <TabsTrigger value="usdc">USDC / Stellar</TabsTrigger>
          <TabsTrigger value="momo">MTN / Airtel</TabsTrigger>
        </TabsList>

        <TabsContent value="usdc" className="mt-4">
          <TransactionTable
            loading={loading}
            data={data}
            columns={[
              { key: 'id', label: 'ID', render: (v) => <code className="text-xs">{compact(v, 8, 0)}</code> },
              { key: 'status', label: 'Status', render: (v) => <StatusBadge status={String(v)} /> },
              { key: 'destination', label: 'Destination', render: (v) => <code className="text-xs">{compact(v)}</code> },
              { key: 'amount', label: 'Amount', render: (v) => `${v} USDC` },
              { key: 'tx_hash', label: 'TX Hash', render: (v) => v ? <code className="text-xs">{compact(v, 8, 0)}</code> : '-' },
              { key: 'created_at', label: 'Created', render: (v) => v ? formatDate(String(v)) : '-' },
            ]}
          />
        </TabsContent>

        <TabsContent value="momo" className="mt-4">
          <TransactionTable
            loading={loading}
            data={data}
            columns={[
              { key: 'id', label: 'ID', render: (v) => <code className="text-xs">{compact(v, 8, 0)}</code> },
              { key: 'status', label: 'Status', render: (v) => <StatusBadge status={String(v)} /> },
              { key: 'provider', label: 'Provider', render: (v) => <Badge variant="outline" className="uppercase text-xs">{v ?? 'mtn'}</Badge> },
              { key: 'recipient_phone', label: 'Phone', render: (v) => v },
              { key: 'amount', label: 'Amount', render: (v, row) => `${v} ${row.currency}` },
              { key: 'mtn_transaction_id', label: 'Ref', render: (v) => v ? <code className="text-xs">{compact(v, 10, 0)}</code> : '-' },
              { key: 'created_at', label: 'Created', render: (v) => v ? formatDate(String(v)) : '-' },
            ]}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function TransactionTable({ loading, data, columns }: {
  loading: boolean
  data: TransactionRow[]
  columns: TransactionColumn[]
}) {
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((c) => <TableHead key={c.key}>{c.label}</TableHead>)}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <TableRow><TableCell colSpan={columns.length} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>
          ) : data.length === 0 ? (
            <TableRow><TableCell colSpan={columns.length} className="text-center py-8 text-muted-foreground">No transactions found</TableCell></TableRow>
          ) : (
            data.map((row) => (
              <TableRow key={row.id}>
                {columns.map((c) => (
                  <TableCell key={c.key}>{c.render(row[c.key], row)}</TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  )
}
