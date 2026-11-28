import { describe, expect, it } from 'vitest'
import { buildExportPayload } from './exportJson'
import type { Timeline } from './types'

const sample: Timeline = {
  id: 'tl-1',
  title: '演示轴',
  summary: '简介',
  coverFrom: '#0d9488',
  coverTo: '#1e3a5f',
  rangeStart: '2024-01-01',
  rangeEnd: null,
  phases: [{ id: 'ph-1', name: '阶段一', sortOrder: 1, colorToken: 'teal' }],
  nodes: [
    {
      id: 'n-1',
      phaseId: 'ph-1',
      occurredAt: '2024-01-02T10:00:00',
      sameDayOrder: 0,
      title: '节点',
      summary: null,
      description: null,
      importance: 'normal',
      tags: ['a'],
      eventSource: null,
      sameTopicEvents: [],
      progress: [
        {
          id: 'p-1',
          occurredAt: '2024-01-03T10:00:00',
          sortOrder: 0,
          title: '进展',
          summary: null,
          eventSource: null,
          sameTopicEvents: [],
        },
      ],
    },
  ],
}

describe('buildExportPayload', () => {
  it('maps cover colors to coverGradient and preserves phases/nodes', () => {
    const payload = buildExportPayload(sample)
    expect(payload.timeline.id).toBe('tl-1')
    expect(payload.timeline.nodeCount).toBe(1)
    expect(payload.timeline.coverGradient).toEqual(['#0d9488', '#1e3a5f'])
    expect(payload.timeline.rangeEnd).toBeNull()
    expect(payload.phases).toHaveLength(1)
    expect(payload.nodes[0].progress).toHaveLength(1)
  })
})
