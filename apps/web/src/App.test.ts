import { describe, expect, it } from 'vitest'
import { DEMO_TIMELINE_ID } from './lib/types'
import { nowInsertAfterIndex } from './lib/datetime'

describe('stage-1 web helpers', () => {
  it('keeps the demo timeline id stable', () => {
    expect(DEMO_TIMELINE_ID).toBe('tl-deepseek-demo')
  })

  it('places the now marker after past nodes in ascending order', () => {
    const nodes = [
      { occurredAt: '2020-01-01T00:00:00Z' },
      { occurredAt: '2099-01-01T00:00:00Z' },
    ]
    expect(nowInsertAfterIndex(nodes, true)).toBe(0)
  })
})
