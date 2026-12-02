import { describe, expect, it } from 'vitest'
import { sortIngestCandidatesByEventTime } from './ingestCandidateSort'
import type { IngestCandidate } from './types'

function row(
  partial: Pick<IngestCandidate, 'id' | 'publishedAtNormalized' | 'createdAt'> &
    Partial<IngestCandidate>,
): IngestCandidate {
  return {
    timelineId: 'tl',
    sourceUrl: 'https://example.com',
    sourceType: 'agent',
    proposedTags: [],
    evidenceSnippets: [],
    confidence: 0.7,
    extractionVersion: 'test',
    ingestStatus: 'candidate',
    updatedAt: partial.createdAt,
    ...partial,
  }
}

describe('sortIngestCandidatesByEventTime', () => {
  it('orders by publishedAt ascending and puts null dates last', () => {
    const sorted = sortIngestCandidatesByEventTime([
      row({ id: 'c', publishedAtNormalized: '2024-06-01T00:00:00Z', createdAt: '2026-01-01T00:00:00Z' }),
      row({ id: 'a', publishedAtNormalized: null, createdAt: '2026-01-01T00:00:01Z' }),
      row({ id: 'b', publishedAtNormalized: '2020-01-01T00:00:00Z', createdAt: '2026-01-01T00:00:02Z' }),
    ])
    expect(sorted.map((x) => x.id)).toEqual(['b', 'c', 'a'])
  })
})
