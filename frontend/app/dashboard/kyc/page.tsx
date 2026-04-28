'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CheckCircle, Clock, XCircle, ShieldCheck } from 'lucide-react'

type KycStatus = 'not_submitted' | 'under_review' | 'approved' | 'rejected'

type StatusInfo = {
  status: KycStatus
  submittedAt?: string
  reviewedAt?: string
  rejectionReason?: string
}

function StatusBanner({ info }: { info: StatusInfo }) {
  if (info.status === 'approved') {
    return (
      <Card className="border-green-200 bg-green-50">
        <CardContent className="flex items-center gap-3 pt-6">
          <CheckCircle className="h-5 w-5 text-green-600" />
          <div>
            <p className="font-medium text-green-800">KYC Approved</p>
            <p className="text-sm text-green-700">Your account is verified. You can request a production API key.</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (info.status === 'under_review') {
    return (
      <Card className="border-yellow-200 bg-yellow-50">
        <CardContent className="flex items-center gap-3 pt-6">
          <Clock className="h-5 w-5 text-yellow-600" />
          <div>
            <p className="font-medium text-yellow-800">Under Review</p>
            <p className="text-sm text-yellow-700">
              Submitted {info.submittedAt ? new Date(info.submittedAt).toLocaleDateString() : ''}. Usually reviewed within 24 hours.
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (info.status === 'rejected') {
    return (
      <Card className="border-red-200 bg-red-50">
        <CardContent className="flex items-center gap-3 pt-6">
          <XCircle className="h-5 w-5 text-red-600" />
          <div>
            <p className="font-medium text-red-800">KYC Rejected</p>
            <p className="text-sm text-red-700">{info.rejectionReason ?? 'Please resubmit with correct documents.'}</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return null
}

export default function KycPage() {
  const [statusInfo, setStatusInfo] = useState<StatusInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const [form, setForm] = useState({
    businessName: '',
    registrationNumber: '',
    ownerName: '',
    ownerIdType: 'national_id',
    ownerIdNumber: '',
    ownerIdDocumentUrl: '',
    country: 'UG',
  })

  useEffect(() => {
    fetch('/api/proxy/kyc/status')
      .then((r) => r.json())
      .then(setStatusInfo)
      .catch(() => setStatusInfo({ status: 'not_submitted' }))
      .finally(() => setLoading(false))
  }, [])

  function handleChange(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError('')

    try {
      const res = await fetch('/api/proxy/kyc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })

      if (!res.ok) {
        const data = await res.json()
        setError(data.error ?? 'Submission failed')
        return
      }

      setSuccess(true)
      setStatusInfo({ status: 'under_review', submittedAt: new Date().toISOString() })
    } catch {
      setError('Connection failed')
    } finally {
      setSubmitting(false)
    }
  }

  const showForm = !loading && (!statusInfo || statusInfo.status === 'not_submitted' || statusInfo.status === 'rejected')

  return (
    <div className="p-8 space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <ShieldCheck className="h-6 w-6" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight">KYC Verification</h1>
          <p className="text-muted-foreground text-sm mt-1">Verify once — your agent operates forever</p>
        </div>
      </div>

      {statusInfo && statusInfo.status !== 'not_submitted' && (
        <StatusBanner info={statusInfo} />
      )}

      {statusInfo?.status === 'approved' ? null : showForm && (
        <Card>
          <CardHeader>
            <CardTitle>Submit Documents</CardTitle>
            <CardDescription>
              This is the one human step. After approval, your agent never needs to do this again.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>Business Name</Label>
                  <Input value={form.businessName} onChange={(e) => handleChange('businessName', e.target.value)} required />
                </div>
                <div className="space-y-1">
                  <Label>Registration Number</Label>
                  <Input value={form.registrationNumber} onChange={(e) => handleChange('registrationNumber', e.target.value)} required />
                </div>
              </div>

              <div className="space-y-1">
                <Label>Owner Full Name</Label>
                <Input value={form.ownerName} onChange={(e) => handleChange('ownerName', e.target.value)} required />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>ID Type</Label>
                  <Select value={form.ownerIdType} onValueChange={(v) => handleChange('ownerIdType', v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="national_id">National ID</SelectItem>
                      <SelectItem value="passport">Passport</SelectItem>
                      <SelectItem value="driving_license">Driving License</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>ID Number</Label>
                  <Input value={form.ownerIdNumber} onChange={(e) => handleChange('ownerIdNumber', e.target.value)} required />
                </div>
              </div>

              <div className="space-y-1">
                <Label>ID Document URL</Label>
                <Input
                  type="url"
                  placeholder="https://... (pre-signed upload URL)"
                  value={form.ownerIdDocumentUrl}
                  onChange={(e) => handleChange('ownerIdDocumentUrl', e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">Upload your document to storage first, then paste the URL here.</p>
              </div>

              <div className="space-y-1">
                <Label>Country</Label>
                <Select value={form.country} onValueChange={(v) => handleChange('country', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UG">Uganda</SelectItem>
                    <SelectItem value="KE">Kenya</SelectItem>
                    <SelectItem value="RW">Rwanda</SelectItem>
                    <SelectItem value="GH">Ghana</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {error && <p className="text-sm text-destructive">{error}</p>}
              {success && <p className="text-sm text-green-600">Submitted successfully. Review typically takes 24 hours.</p>}

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Submit KYC'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">What happens after approval?</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>1. Your <Badge variant="secondary" className="text-xs">testnet</Badge> key becomes a <Badge variant="default" className="text-xs">live</Badge> key</p>
          <p>2. Transaction limits are raised to production levels</p>
          <p>3. Your agent can operate autonomously — no further human steps</p>
        </CardContent>
      </Card>
    </div>
  )
}
