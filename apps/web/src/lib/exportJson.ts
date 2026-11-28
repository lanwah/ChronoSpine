import type { Timeline } from './types'
import { DEFAULT_COVER_FROM, DEFAULT_COVER_TO } from './types'

export type TimelineExportPayload = {
  timeline: {
    id: string
    title: string
    summary: string | null
    rangeStart: string | null
    rangeEnd: string | null
    nodeCount: number
    coverGradient: [string, string]
  }
  phases: Timeline['phases']
  nodes: Timeline['nodes']
}

/** Build a sample-timeline.json–compatible export from a loaded aggregate. */
export function buildExportPayload(data: Timeline): TimelineExportPayload {
  return {
    timeline: {
      id: data.id,
      title: data.title,
      summary: data.summary ?? null,
      rangeStart: data.rangeStart ?? null,
      rangeEnd: data.rangeEnd ?? null,
      nodeCount: data.nodes.length,
      coverGradient: [data.coverFrom ?? DEFAULT_COVER_FROM, data.coverTo ?? DEFAULT_COVER_TO],
    },
    phases: data.phases,
    nodes: data.nodes,
  }
}

export function downloadTimelineJson(payload: TimelineExportPayload, fileName?: string) {
  const name =
    fileName ??
    `chronospine-${payload.timeline.id || 'export'}-${new Date().toISOString().slice(0, 10)}.json`
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}
