import type { Phase } from './types'

/** Display name for the current node phase; empty means ungrouped. */
export function phaseNameForId(phases: Phase[], phaseId?: string | null): string {
  if (!phaseId) return ''
  return phases.find((p) => p.id === phaseId)?.name ?? ''
}

/** Match typed text to an existing phase (trim + case-insensitive name). */
export function findPhaseByName(phases: Phase[], text: string): Phase | undefined {
  const key = text.trim().toLowerCase()
  if (!key) return undefined
  return phases.find((p) => p.name.trim().toLowerCase() === key)
}

/**
 * Resolve combobox text to phaseId: empty → null; known name → id; otherwise caller must create.
 */
export function resolvePhaseIdFromText(phases: Phase[], text: string): string | null | 'create' {
  const trimmed = text.trim()
  if (!trimmed) return null
  const hit = findPhaseByName(phases, trimmed)
  if (hit) return hit.id
  return 'create'
}