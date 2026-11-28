import { describe, expect, it } from 'vitest'
import { DEMO_TIMELINE_ID } from './lib/types'
import {
  formatInstant,
  fromDatetimeLocalValue,
  nowInsertAfterIndex,
  toDatetimeLocalValue,
} from './lib/datetime'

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

  it('keeps datetime-local wall clock without UTC shift', () => {
    expect(fromDatetimeLocalValue('2024-12-26T10:00')).toBe('2024-12-26T10:00:00')
    expect(toDatetimeLocalValue('2024-12-26T10:00:00')).toBe('2024-12-26T10:00')
    expect(formatInstant('2024-12-26T10:00:00')).toBe('2024-12-26 10:00')
  })
})
