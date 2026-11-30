import type { IngestCandidate, IngestEvidence } from './types'

/** Matches docs/llm-ingestion-roadmap.md §6 confidence bands. */
export const CONFIDENCE_HIGH = 0.85
export const CONFIDENCE_REVIEW = 0.6

export type ConfidenceBand = 'high' | 'review' | 'low'

export type ConfirmBlocker =
  | 'missing_title'
  | 'missing_published_at'
  | 'missing_evidence'

export type CandidateQualityInput = {
  proposedTitle?: string | null
  publishedAtNormalized?: string | null
  evidenceSnippets?: Array<Pick<IngestEvidence, 'snippet'> | string> | null
  confidence: number
}

export type CandidateQuality = {
  confidenceBand: ConfidenceBand
  confidenceLabel: string
  blockers: ConfirmBlocker[]
  blockerLabels: string[]
  canConfirm: boolean
  needsAttention: boolean
}

const BLOCKER_LABELS: Record<ConfirmBlocker, string> = {
  missing_title: '缺少标题',
  missing_published_at: '缺少规范化时间',
  missing_evidence: '缺少证据片段',
}

export function confidenceBand(confidence: number): ConfidenceBand {
  if (confidence >= CONFIDENCE_HIGH) return 'high'
  if (confidence >= CONFIDENCE_REVIEW) return 'review'
  return 'low'
}

export function confidenceLabel(band: ConfidenceBand): string {
  switch (band) {
    case 'high':
      return '可直接确认'
    case 'review':
      return '需人工复核'
    case 'low':
      return '建议拒绝'
  }
}

function hasEvidence(
  evidence: CandidateQualityInput['evidenceSnippets'],
): boolean {
  if (evidence == null || evidence.length === 0) return false
  return evidence.some((item) => {
    const snippet = typeof item === 'string' ? item : item.snippet
    return snippet != null && snippet.trim() !== ''
  })
}

/** Aligns with API `/api/ingest/confirm` required fields. */
export function listConfirmBlockers(input: CandidateQualityInput): ConfirmBlocker[] {
  const blockers: ConfirmBlocker[] = []
  if (input.proposedTitle == null || input.proposedTitle.trim() === '') {
    blockers.push('missing_title')
  }
  if (input.publishedAtNormalized == null || String(input.publishedAtNormalized).trim() === '') {
    blockers.push('missing_published_at')
  }
  if (!hasEvidence(input.evidenceSnippets)) {
    blockers.push('missing_evidence')
  }
  return blockers
}

export function assessCandidateQuality(input: CandidateQualityInput): CandidateQuality {
  const band = confidenceBand(input.confidence)
  const blockers = listConfirmBlockers(input)
  return {
    confidenceBand: band,
    confidenceLabel: confidenceLabel(band),
    blockers,
    blockerLabels: blockers.map((b) => BLOCKER_LABELS[b]),
    canConfirm: blockers.length === 0,
    needsAttention: band === 'low' || blockers.length > 0,
  }
}

export function assessIngestCandidate(row: IngestCandidate): CandidateQuality {
  return assessCandidateQuality({
    proposedTitle: row.proposedTitle,
    publishedAtNormalized: row.publishedAtNormalized,
    evidenceSnippets: row.evidenceSnippets,
    confidence: row.confidence,
  })
}
