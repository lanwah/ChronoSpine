import { describe, expect, it } from 'vitest'
import { filterNodes } from './filterNodes'
import type { EventNode } from './types'

function node(partial: Partial<EventNode> & Pick<EventNode, 'id' | 'title' | 'occurredAt'>): EventNode {
  return {
    sameDayOrder: 0,
    importance: 'normal',
    tags: [],
    sameTopicEvents: [],
    progress: [],
    ...partial,
  }
}

describe('filterNodes', () => {
  const sample = [
    node({ id: '1', title: 'Alpha 发布', summary: '首版', occurredAt: '2024-01-10T10:00:00', tags: ['发布', '模型'], phaseId: 'ph-1' }),
    node({ id: '2', title: '融资', summary: 'A 轮', occurredAt: '2024-06-01T10:00:00', tags: ['融资'], phaseId: 'ph-2' }),
    node({ id: '3', title: '开源', occurredAt: '2025-01-15T10:00:00', tags: ['开源', '发布'], phaseId: 'ph-2' }),
  ]

  it('filters by keyword across title summary tags', () => {
    expect(filterNodes(sample, { keyword: '融资' }).map((n) => n.id)).toEqual(['2'])
    expect(filterNodes(sample, { keyword: '发布' }).map((n) => n.id)).toEqual(['1', '3'])
  })

  it('filters by tag conjunction and phase', () => {
    expect(filterNodes(sample, { tags: ['发布'] }).map((n) => n.id)).toEqual(['1', '3'])
    expect(filterNodes(sample, { tags: ['发布'], phaseId: 'ph-2' }).map((n) => n.id)).toEqual(['3'])
  })

  it('filters by date range inclusive of day bounds', () => {
    expect(filterNodes(sample, { dateFrom: '2024-06-01', dateTo: '2024-12-31' }).map((n) => n.id)).toEqual(['2'])
  })
})
