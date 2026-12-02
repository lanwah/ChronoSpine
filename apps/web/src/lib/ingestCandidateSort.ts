import type { IngestCandidate } from './types'

/** Earliest event first; missing publishedAt last; CreatedAt/Id as tiebreakers. */
export function compareIngestCandidatesByEventTime(a: IngestCandidate, b: IngestCandidate): number {
  const aTime = a.publishedAtNormalized
  const bTime = b.publishedAtNormalized
  if (aTime == null && bTime == null) {
    const byCreated = a.createdAt.localeCompare(b.createdAt)
    return byCreated !== 0 ? byCreated : a.id.localeCompare(b.id)
  }
  if (aTime == null) return 1
  if (bTime == null) return -1
  const byPub = aTime.localeCompare(bTime)
  if (byPub !== 0) return byPub
  const byCreated = a.createdAt.localeCompare(b.createdAt)
  return byCreated !== 0 ? byCreated : a.id.localeCompare(b.id)
}

export function sortIngestCandidatesByEventTime(rows: IngestCandidate[]): IngestCandidate[] {
  return [...rows].sort(compareIngestCandidatesByEventTime)
}
