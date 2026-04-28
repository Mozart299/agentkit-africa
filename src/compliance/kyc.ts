import { db } from '../db'

export type KycStatus = 'pending' | 'under_review' | 'approved' | 'rejected'

export type KycSubmission = {
  businessName: string
  registrationNumber: string
  ownerName: string
  ownerIdType: 'national_id' | 'passport' | 'driving_license'
  ownerIdNumber: string
  ownerIdDocumentUrl: string
  country: string
}

export async function submitKyc(agentId: string, submission: KycSubmission): Promise<{
  status: KycStatus
  submissionId: string
}> {
  // Check if already approved
  const { data: agent } = await db
    .from('agents')
    .select('kyc_status')
    .eq('id', agentId)
    .single()

  if (agent?.kyc_status === 'approved') {
    throw new Error('kyc_already_approved')
  }

  // Upsert KYC submission
  const { data, error } = await db
    .from('kyc_submissions')
    .upsert({
      agent_id: agentId,
      business_name: submission.businessName,
      registration_number: submission.registrationNumber,
      owner_name: submission.ownerName,
      owner_id_type: submission.ownerIdType,
      owner_id_number: submission.ownerIdNumber,
      owner_id_document_url: submission.ownerIdDocumentUrl,
      country: submission.country,
      status: 'under_review',
      submitted_at: new Date().toISOString(),
    }, { onConflict: 'agent_id' })
    .select('id')
    .single()

  if (error || !data) throw new Error('failed_to_submit_kyc')

  // Update agent KYC status
  await db.from('agents').update({ kyc_status: 'pending' }).eq('id', agentId)

  return { status: 'under_review', submissionId: data.id }
}

export async function getKycStatus(agentId: string): Promise<{
  status: KycStatus
  submittedAt?: string
  reviewedAt?: string
  rejectionReason?: string
} | null> {
  const { data } = await db
    .from('kyc_submissions')
    .select('status, submitted_at, reviewed_at, rejection_reason')
    .eq('agent_id', agentId)
    .single()

  if (!data) return null

  return {
    status: data.status,
    submittedAt: data.submitted_at,
    reviewedAt: data.reviewed_at,
    rejectionReason: data.rejection_reason,
  }
}
