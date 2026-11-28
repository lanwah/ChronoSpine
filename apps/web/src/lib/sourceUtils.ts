import type { ProgressItem, SourceRef } from './types'

export function normalizeSourceRef(ref: SourceRef | null | undefined): SourceRef | null {
  if (ref == null || typeof ref !== 'object') return null
  const label = (ref.label ?? '').trim()
  const url = (ref.url ?? '').trim() || null
  const publisher = (ref.publisher ?? '').trim() || null
  const occurredAt = (ref.occurredAt ?? '').trim() || null
  if (!label && !url && !publisher) return null
  return {
    label: label || publisher || url || '来源',
    url,
    publisher,
    occurredAt,
  }
}

export function resolveSourceAt(ref: SourceRef | null | undefined, fallbackAt: string | null) {
  const r = normalizeSourceRef(ref)
  if (r?.occurredAt) return r.occurredAt
  return fallbackAt
}

export function isApproximateSourceTime(ref: SourceRef | null | undefined) {
  const r = normalizeSourceRef(ref)
  return Boolean(r && !r.occurredAt)
}

export function normalizeSameTopicEvents(items: SourceRef[] | null | undefined) {
  if (!Array.isArray(items)) return []
  return items.map(normalizeSourceRef).filter((x): x is SourceRef => x != null)
}

export function isThirdPartyOnly(context: {
  eventSource?: SourceRef | null
  sameTopicEvents?: SourceRef[] | null
}) {
  const src = normalizeSourceRef(context.eventSource)
  const topics = normalizeSameTopicEvents(context.sameTopicEvents)
  return !src && topics.length > 0
}

export function formatPublisherLabel(ref: SourceRef) {
  if (ref.publisher && ref.label) return `${ref.publisher}：${ref.label}`
  return ref.publisher || ref.label || '来源'
}

export function sortProgressByTime(progress: ProgressItem[]) {
  return [...progress].sort(
    (a, b) => new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime(),
  )
}

export function latestProgress(progress: ProgressItem[]) {
  const sorted = sortProgressByTime(progress)
  return sorted.length ? sorted[sorted.length - 1] : null
}

export function hasDrillAxisChildren(context: {
  eventSource?: SourceRef | null
  sameTopicEvents?: SourceRef[] | null
  progress?: ProgressItem[] | null
}) {
  if (normalizeSourceRef(context.eventSource)) return true
  if (normalizeSameTopicEvents(context.sameTopicEvents).length) return true
  if (Array.isArray(context.progress) && context.progress.length) return true
  return false
}
