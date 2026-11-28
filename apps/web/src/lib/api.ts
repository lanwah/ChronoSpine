import type {
  NodeInput,
  ProgressInput,
  ShareLinkInfo,
  Timeline,
  TimelineInput,
  TimelineListItem,
} from './types'
import { DEMO_TIMELINE_ID } from './types'

async function readJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(text || `请求失败（${res.status}）`)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export async function listTimelines(): Promise<TimelineListItem[]> {
  let rows = await readJson<TimelineListItem[]>(await fetch('/api/timelines'))
  if (rows.length === 0) {
    await fetch('/api/seed', { method: 'POST' })
    rows = await readJson<TimelineListItem[]>(await fetch('/api/timelines'))
  }
  return rows
}

export async function createTimeline(input: TimelineInput) {
  return readJson<TimelineListItem>(
    await fetch('/api/timelines', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
  )
}

export async function updateTimeline(id: string, input: TimelineInput) {
  return readJson<TimelineListItem>(
    await fetch(`/api/timelines/${id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
  )
}

export async function deleteTimeline(id: string) {
  return readJson(await fetch(`/api/timelines/${id}`, { method: 'DELETE' }))
}

export async function loadTimeline(id: string): Promise<Timeline> {
  let res = await fetch(`/api/timelines/${id}`)
  if (res.status === 404 && id === DEMO_TIMELINE_ID) {
    await fetch('/api/seed', { method: 'POST' })
    res = await fetch(`/api/timelines/${id}`)
  }
  return readJson<Timeline>(res)
}

export async function loadSharedTimeline(token: string): Promise<Timeline> {
  return readJson<Timeline>(await fetch(`/api/share/${encodeURIComponent(token)}`))
}

export async function getShareLink(timelineId: string): Promise<ShareLinkInfo | null> {
  const res = await fetch(`/api/timelines/${timelineId}/share`)
  if (res.status === 404) return null
  return readJson<ShareLinkInfo>(res)
}

export async function createShareLink(timelineId: string): Promise<ShareLinkInfo> {
  return readJson<ShareLinkInfo>(
    await fetch(`/api/timelines/${timelineId}/share`, { method: 'POST' }),
  )
}

export async function deleteShareLink(timelineId: string) {
  return readJson(await fetch(`/api/timelines/${timelineId}/share`, { method: 'DELETE' }))
}

export async function createNode(timelineId: string, input: NodeInput) {
  return readJson(
    await fetch(`/api/timelines/${timelineId}/nodes`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
  )
}

export async function updateNode(id: string, input: NodeInput) {
  return readJson(
    await fetch(`/api/nodes/${id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
  )
}

export async function deleteNode(id: string) {
  return readJson(await fetch(`/api/nodes/${id}`, { method: 'DELETE' }))
}

export async function reorderNode(id: string, direction: 'up' | 'down') {
  return readJson(
    await fetch(`/api/nodes/${id}/reorder`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ direction }),
    }),
  )
}

export async function createProgress(nodeId: string, input: ProgressInput) {
  return readJson(
    await fetch(`/api/nodes/${nodeId}/progress`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
  )
}

export async function updateProgress(id: string, input: ProgressInput) {
  return readJson(
    await fetch(`/api/progress/${id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
  )
}

export async function deleteProgress(id: string) {
  return readJson(await fetch(`/api/progress/${id}`, { method: 'DELETE' }))
}
