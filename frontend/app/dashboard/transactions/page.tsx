'use client'

import { useEffect, useState, useCallback } from 'react'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { supabase } from '@/lib/supabase'

type Status = 'all' | 'success' | 'pending' | 'failed'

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

function useTransactions(tab: string, status: Status) {
  const [data, setData] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const fetch_ = useCallback(() => {
    const endpoint = tab === 'usdc' ? '/api/proxy/payments' : '/api/proxy/mobile-money'
    fetch(endpoint)
      .then((r) => r.json())
      .then((rows) => {
        setData(status === 'all' ? rows : rows.filter((r: any) => r.status === status))
      })
      .catch(() => setData([]))
      .finally(() => setLoading(false))
  }, [tab, status])

  useEffect(() => {
    setLoading(true)
    fetch_()

    // Supabase Realtime — re-fetch when the relevant table changes
    const table = tab === 'usdc' ? 'payments' : 'mobile_money_transfers'
    const channel = supabase
      .channel(`realtime:${table}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, () => {
        fetch_()
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [tab, status, fetch_])

  return { data, loading }
}

export default function TransactionsPage() {
  const [tab, setTab] = useState('usdc')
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

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="usdc">USDC / Stellar</TabsTrigger>
          <TabsTrigger value="momo">MTN / Airtel</TabsTrigger>
        </TabsList>

        <TabsContent value="usdc" className="mt-4">
          <TransactionTable
            loading={loading}
            data={data}
            columns={[
              { key: 'id', label: 'ID', render: (v) => <code className="text-xs">{v.slice(0, 8)}…</code> },
              { key: 'status', label: 'Status', render: (v) => <StatusBadge status={v} /> },
              { key: 'destination', label: 'Destination', render: (v) => <code className="text-xs">{v.slice(0, 8)}…{v.slice(-4)}</code> },
              { key: 'amount', label: 'Amount', render: (v) => `${v} USDC` },
              { key: 'tx_hash', label: 'TX Hash', render: (v) => v ? <code className="text-xs">{v.slice(0, 8)}…</code> : '—' },
              { key: 'created_at', label: 'Created', render: (v) => formatDate(v) },
            ]}
          />
        </TabsContent>

        <TabsContent value="momo" className="mt-4">
          <TransactionTable
            loading={loading}
            data={data}
            columns={[
              { key: 'id', label: 'ID', render: (v) => <code className="text-xs">{v.slice(0, 8)}…</code> },
              { key: 'status', label: 'Status', render: (v) => <StatusBadge status={v} /> },
              { key: 'provider', label: 'Provider', render: (v) => <Badge variant="outline" className="uppercase text-xs">{v ?? 'mtn'}</Badge> },
              { key: 'recipient_phone', label: 'Phone', render: (v) => v },
              { key: 'amount', label: 'Amount', render: (v, row) => `${v} ${row.currency}` },
              { key: 'mtn_transaction_id', label: 'Ref', render: (v) => v ? <code className="text-xs">{v.slice(0, 10)}…</code> : '—' },
              { key: 'created_at', label: 'Created', render: (v) => formatDate(v) },
            ]}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function TransactionTable({ loading, data, columns }: {
  loading: boolean
  data: any[]
  columns: { key: string; label: string; render: (v: any, row?: any) => React.ReactNode }[]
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
