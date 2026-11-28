import { describe, expect, it } from 'vitest'
import { buildNodeSpineItems } from './spineItems'
import type { EventNode } from './types'

describe('buildNodeSpineItems', () => {
  it('orders source, same-topic, and progress for a node', () => {
    const node: EventNode = {
      id: 'n1',
      occurredAt: '2024-01-01T10:00:00Z',
      sameDayOrder: 0,
      title: 'Demo',
      importance: 'normal',
      tags: [],
      eventSource: { label: 'Official', publisher: 'DeepSeek', url: 'https://example.com' },
      sameTopicEvents: [{ label: 'Coverage', publisher: 'News' }],
      progress: [
        {
          id: 'p1',
          occurredAt: '2024-01-02T10:00:00Z',
          sortOrder: 0,
          title: 'Follow-up',
          sameTopicEvents: [],
        },
      ],
    }

    const items = buildNodeSpineItems(node, true)
    expect(items.map((x) => x.kind)).toEqual(['source', 'sameTopic', 'latestProgress'])
    expect(items.some((x) => x.kind === 'latestProgress' && x.drillable === false)).toBe(true)
  })
})
