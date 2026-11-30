import { describe, expect, it } from 'vitest'
import { normalizeBootstrapMetrics } from './bootstrapMetrics'

describe('normalizeBootstrapMetrics', () => {
  it('reads camelCase metrics with failures', () => {
    const m = normalizeBootstrapMetrics({
      discovered: 3,
      processed: 3,
      created: 1,
      skipped: 1,
      failed: 1,
      failures: [{ url: 'https://a.example/x', error: 'timeout' }],
    })
    expect(m?.discovered).toBe(3)
    expect(m?.failures).toEqual([{ url: 'https://a.example/x', error: 'timeout' }])
  })

  it('reads PascalCase legacy metrics', () => {
    const m = normalizeBootstrapMetrics({
      Discovered: 2,
      Processed: 2,
      Created: 2,
      Skipped: 0,
      Failed: 0,
      Failures: [{ Url: 'https://b.example', Error: 'boom' }],
    })
    expect(m?.discovered).toBe(2)
    expect(m?.failures[0]).toEqual({ url: 'https://b.example', error: 'boom' })
  })
})
