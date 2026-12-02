import { describe, expect, it } from 'vitest'
import { findPhaseByName, phaseNameForId, resolvePhaseIdFromText } from './phaseResolve'
import type { Phase } from './types'

const phases: Phase[] = [
  { id: 'ph-1', name: '创立与定位', sortOrder: 1, colorToken: 'teal' },
  { id: 'ph-2', name: '模型发布', sortOrder: 2, colorToken: 'amber' },
]

describe('phaseResolve', () => {
  it('maps phase id to name and treats empty as ungrouped', () => {
    expect(phaseNameForId(phases, 'ph-1')).toBe('创立与定位')
    expect(phaseNameForId(phases, null)).toBe('')
    expect(phaseNameForId(phases, 'missing')).toBe('')
  })

  it('finds phase by name case-insensitively', () => {
    expect(findPhaseByName(phases, ' 模型发布 ')?.id).toBe('ph-2')
    expect(findPhaseByName(phases, '新阶段')).toBeUndefined()
  })

  it('resolves text to id, null, or create', () => {
    expect(resolvePhaseIdFromText(phases, '')).toBe(null)
    expect(resolvePhaseIdFromText(phases, '   ')).toBe(null)
    expect(resolvePhaseIdFromText(phases, '模型发布')).toBe('ph-2')
    expect(resolvePhaseIdFromText(phases, '融资期')).toBe('create')
  })
})