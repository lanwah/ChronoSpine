import { describe, expect, it } from 'vitest'
import {
  assessCandidateQuality,
  confidenceBand,
  listConfirmBlockers,
} from './ingestCandidateQuality'

describe('ingestCandidateQuality', () => {
  it('maps confidence bands per roadmap thresholds', () => {
    expect(confidenceBand(0.85)).toBe('high')
    expect(confidenceBand(0.84)).toBe('review')
    expect(confidenceBand(0.6)).toBe('review')
    expect(confidenceBand(0.59)).toBe('low')
  })

  it('blocks confirm when title, time, or evidence is missing', () => {
    expect(
      listConfirmBlockers({
        proposedTitle: '  ',
        publishedAtNormalized: null,
        evidenceSnippets: [],
        confidence: 0.9,
      }),
    ).toEqual(['missing_title', 'missing_published_at', 'missing_evidence'])

    expect(
      listConfirmBlockers({
        proposedTitle: '发布',
        publishedAtNormalized: '2025-10-17T00:00:00Z',
        evidenceSnippets: [{ snippet: '  ' }],
        confidence: 0.9,
      }),
    ).toEqual(['missing_evidence'])
  })

  it('allows confirm when required fields are present', () => {
    const q = assessCandidateQuality({
      proposedTitle: 'DeepSeek 更新',
      publishedAtNormalized: '2025-10-17T00:00:00Z',
      evidenceSnippets: [{ snippet: '官网公告片段' }],
      confidence: 0.5,
    })
    expect(q.canConfirm).toBe(true)
    expect(q.confidenceBand).toBe('low')
    expect(q.confidenceLabel).toBe('建议拒绝')
    expect(q.needsAttention).toBe(true)
  })

  it('treats string evidence lines as valid', () => {
    expect(
      listConfirmBlockers({
        proposedTitle: '标题',
        publishedAtNormalized: '2024-01-01T00:00:00Z',
        evidenceSnippets: ['一行证据'],
        confidence: 0.9,
      }),
    ).toEqual([])
  })
})
