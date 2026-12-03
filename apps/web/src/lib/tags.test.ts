import { describe, expect, it } from 'vitest'
import { collectUniqueTags, formatTagInput, parseTagInput } from './tags'

describe('parseTagInput', () => {
  it('splits commas and顿号, trims, and dedupes case-insensitively', () => {
    expect(parseTagInput('母公司奠基, AI策略，ai策略、融资')).toEqual(['母公司奠基', 'AI策略', '融资'])
  })
})

describe('formatTagInput', () => {
  it('joins with comma+space after normalize', () => {
    expect(formatTagInput(['母公司奠基', ' AI策略 ', '母公司奠基'])).toBe('母公司奠基, AI策略')
  })
})

describe('collectUniqueTags', () => {
  it('aggregates across nodes and keeps first casing', () => {
    expect(collectUniqueTags([{ tags: ['B', 'a'] }, { tags: ['A', ''] }, { tags: null }])).toEqual(
      ['a', 'B'].sort((x, y) => x.localeCompare(y, 'zh')),
    )
  })
})
