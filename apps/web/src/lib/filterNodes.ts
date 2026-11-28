import type { EventNode } from './types'

export type NodeFilter = {
  keyword?: string
  phaseId?: string
  tags?: string[]
  dateFrom?: string
  dateTo?: string
}

/** Client-side node filter (stage 2; mirrors GET /api/timelines/{id}/nodes query semantics). */
export function filterNodes(nodes: EventNode[], filter: NodeFilter): EventNode[] {
  const kw = (filter.keyword ?? '').trim().toLowerCase()
  const tags = filter.tags ?? []
  let list = [...nodes]

  if (filter.phaseId) list = list.filter((n) => n.phaseId === filter.phaseId)
  if (tags.length) list = list.filter((n) => tags.every((t) => n.tags.includes(t)))
  if (filter.dateFrom) {
    const fromMs = new Date(`${filter.dateFrom}T00:00:00`).getTime()
    list = list.filter((n) => new Date(n.occurredAt).getTime() >= fromMs)
  }
  if (filter.dateTo) {
    const toMs = new Date(`${filter.dateTo}T23:59:59`).getTime()
    list = list.filter((n) => new Date(n.occurredAt).getTime() <= toMs)
  }
  if (kw) {
    list = list.filter(
      (n) =>
        n.title.toLowerCase().includes(kw) ||
        (n.summary ?? '').toLowerCase().includes(kw) ||
        n.tags.some((t) => t.toLowerCase().includes(kw)),
    )
  }
  return list
}
