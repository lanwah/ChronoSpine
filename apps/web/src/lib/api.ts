import { normalizeBootstrapMetrics } from './bootstrapMetrics'
import { sortIngestCandidatesByEventTime } from './ingestCandidateSort'
import type {
  AuthResponse,
  AuthUser,
  IngestCandidate,
  IngestJob,
  AnalyzeIngestResult,
  IngestSession,
  NodeInput,
  ProgressInput,
  SessionExtractResult,
  ShareLinkInfo,
  Phase,
  PhaseInput,
  PhaseWithStats,
  TagStat,
  Timeline,
  TimelineInput,
  TimelineListItem,
} from './types'
import { DEMO_TIMELINE_ID } from './types'

const TOKEN_KEY = 'chronospine.auth.token'

let authToken: string | null = typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null

export function getAuthToken() {
  return authToken
}

export function setAuthToken(token: string | null) {
  authToken = token
  if (typeof localStorage === 'undefined') return
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

function formatApiErrorBody(text: string, status: number): string {
  if (!text) return `请求失败（${status}）`
  try {
    const parsed = JSON.parse(text) as { error?: unknown; detail?: unknown }
    const error = typeof parsed.error === 'string' ? parsed.error.trim() : ''
    const detail = typeof parsed.detail === 'string' ? parsed.detail.trim() : ''
    if (error && detail) {
      if (/timeout|canceled|cancelled/i.test(detail)) {
        return error === 'analyze ingest failed'
          ? '智能采集超时：分析耗时过长，请稍后重试或提高 Llm:TimeoutSeconds。'
          : `${error}（超时）`
      }
      return detail.length <= 240 ? `${error}：${detail}` : error
    }
    if (error) return error
  } catch {
    /* keep raw text */
  }
  return text
}

async function readJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(formatApiErrorBody(text, res.status))
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers)
  if (authToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${authToken}`)
  }
  return fetch(input, { ...init, headers })
}

export async function register(email: string, password: string, displayName?: string) {
  return readJson<AuthResponse>(
    await apiFetch('/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password, displayName }),
    }),
  )
}

export async function login(email: string, password: string) {
  return readJson<AuthResponse>(
    await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    }),
  )
}

export async function fetchMe(): Promise<AuthUser> {
  return readJson<AuthUser>(await apiFetch('/api/me'))
}

export async function listTimelines(): Promise<TimelineListItem[]> {
  let rows = await readJson<TimelineListItem[]>(await apiFetch('/api/timelines'))
  if (rows.length === 0) {
    await apiFetch('/api/seed', { method: 'POST' })
    rows = await readJson<TimelineListItem[]>(await apiFetch('/api/timelines'))
  }
  return rows
}

export async function createTimeline(input: TimelineInput) {
  return readJson<TimelineListItem>(
    await apiFetch('/api/timelines', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
  )
}

export async function updateTimeline(id: string, input: TimelineInput) {
  return readJson<TimelineListItem>(
    await apiFetch(`/api/timelines/${id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
  )
}

export async function deleteTimeline(id: string) {
  return readJson(await apiFetch(`/api/timelines/${id}`, { method: 'DELETE' }))
}

export async function loadTimeline(id: string): Promise<Timeline> {
  let res = await apiFetch(`/api/timelines/${id}`)
  if (res.status === 404 && id === DEMO_TIMELINE_ID) {
    await apiFetch('/api/seed', { method: 'POST' })
    res = await apiFetch(`/api/timelines/${id}`)
  }
  return readJson<Timeline>(res)
}

export async function loadSharedTimeline(token: string): Promise<Timeline> {
  return readJson<Timeline>(await fetch(`/api/share/${encodeURIComponent(token)}`))
}

export async function getShareLink(timelineId: string): Promise<ShareLinkInfo | null> {
  const res = await apiFetch(`/api/timelines/${timelineId}/share`)
  if (res.status === 404) return null
  return readJson<ShareLinkInfo>(res)
}

export async function createShareLink(timelineId: string): Promise<ShareLinkInfo> {
  return readJson<ShareLinkInfo>(
    await apiFetch(`/api/timelines/${timelineId}/share`, { method: 'POST' }),
  )
}

export async function deleteShareLink(timelineId: string) {
  return readJson(await apiFetch(`/api/timelines/${timelineId}/share`, { method: 'DELETE' }))
}

export async function listPhasesWithStats(timelineId: string): Promise<PhaseWithStats[]> {
  return readJson<PhaseWithStats[]>(await apiFetch(`/api/timelines/${timelineId}/phases`))
}

export async function listTimelineTags(timelineId: string): Promise<TagStat[]> {
  return readJson<TagStat[]>(await apiFetch(`/api/timelines/${timelineId}/tags`))
}

export async function createPhase(timelineId: string, input: PhaseInput): Promise<Phase> {
  return readJson<Phase>(
    await apiFetch(`/api/timelines/${timelineId}/phases`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
  )
}

export async function deletePhase(timelineId: string, phaseId: string) {
  return readJson(await apiFetch(`/api/timelines/${timelineId}/phases/${encodeURIComponent(phaseId)}`, { method: 'DELETE' }))
}

export async function createNode(timelineId: string, input: NodeInput) {
  return readJson(
    await apiFetch(`/api/timelines/${timelineId}/nodes`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
  )
}

export async function updateNode(id: string, input: NodeInput) {
  return readJson(
    await apiFetch(`/api/nodes/${id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
  )
}

export async function deleteNode(id: string) {
  return readJson(await apiFetch(`/api/nodes/${id}`, { method: 'DELETE' }))
}

export async function reorderNode(id: string, direction: 'up' | 'down') {
  return readJson(
    await apiFetch(`/api/nodes/${id}/reorder`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ direction }),
    }),
  )
}

export async function createProgress(nodeId: string, input: ProgressInput) {
  return readJson(
    await apiFetch(`/api/nodes/${nodeId}/progress`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
  )
}

export async function updateProgress(id: string, input: ProgressInput) {
  return readJson(
    await apiFetch(`/api/progress/${id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
  )
}

export async function deleteProgress(id: string) {
  return readJson(await apiFetch(`/api/progress/${id}`, { method: 'DELETE' }))
}

export async function ingestNodeUrl(timelineId: string, nodeUrl: string): Promise<IngestCandidate> {
  return readJson<IngestCandidate>(
    await apiFetch('/api/ingest/node', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ timelineId, nodeUrl }),
    }),
  )
}

export async function listIngestCandidates(timelineId: string, status = 'candidate'): Promise<IngestCandidate[]> {
  const qs = new URLSearchParams()
  if (status) qs.set('status', status)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  const rows = await readJson<IngestCandidate[]>(
    await apiFetch(`/api/timelines/${timelineId}/ingest/candidates${suffix}`),
  )
  return sortIngestCandidatesByEventTime(rows)
}

export async function updateIngestCandidate(
  candidateId: string,
  payload: {
    proposedTitle?: string
    proposedSummary?: string
    proposedDescription?: string
    publishedAtRaw?: string
    publishedAtNormalized?: string | null
    proposedTags?: string[]
    evidenceSnippets?: string[]
  },
): Promise<IngestCandidate> {
  return readJson<IngestCandidate>(
    await apiFetch(`/api/ingest/candidates/${candidateId}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  )
}

export async function confirmIngestCandidate(candidateId: string): Promise<void> {
  await readJson(
    await apiFetch('/api/ingest/confirm', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ candidateId, action: 'create_or_update' }),
    }),
  )
}

export async function rejectIngestCandidate(candidateId: string): Promise<void> {
  await readJson(
    await apiFetch('/api/ingest/confirm', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ candidateId, action: 'reject' }),
    }),
  )
}

export async function startBootstrapIngest(
  timelineId: string,
  officialSiteUrl: string,
  maxPages?: number,
): Promise<{ jobId: string; status: string }> {
  return readJson(
    await apiFetch('/api/ingest/bootstrap', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ timelineId, officialSiteUrl, maxPages }),
    }),
  )
}

export async function listIngestJobs(timelineId: string): Promise<IngestJob[]> {
  const rows = await readJson<RawIngestJob[]>(await apiFetch(`/api/timelines/${timelineId}/ingest/jobs`))
  return rows.map(normalizeIngestJob)
}

export async function getIngestJob(jobId: string): Promise<IngestJob> {
  return normalizeIngestJob(await readJson<RawIngestJob>(await apiFetch(`/api/ingest/jobs/${jobId}`)))
}

export async function retryIngestJob(jobId: string): Promise<IngestJob> {
  return normalizeIngestJob(
    await readJson<RawIngestJob>(
      await apiFetch(`/api/ingest/jobs/${jobId}/retry`, {
        method: 'POST',
      }),
    ),
  )
}

export async function analyzeIngest(
  timelineId: string,
  input: { sourceUrl?: string; topic?: string },
): Promise<AnalyzeIngestResult> {
  return readJson<AnalyzeIngestResult>(
    await apiFetch('/api/ingest/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        timelineId,
        sourceUrl: input.sourceUrl,
        topic: input.topic,
      }),
    }),
  )
}

export async function createIngestSession(timelineId: string, topic?: string): Promise<IngestSession> {
  return readJson<IngestSession>(
    await apiFetch('/api/ingest/sessions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ timelineId, topic }),
    }),
  )
}

export async function getIngestSession(sessionId: string): Promise<IngestSession> {
  return readJson<IngestSession>(await apiFetch(`/api/ingest/sessions/${sessionId}`))
}

export async function postIngestSessionMessage(sessionId: string, content: string): Promise<IngestSession> {
  return readJson<IngestSession>(
    await apiFetch(`/api/ingest/sessions/${sessionId}/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content }),
    }),
  )
}

export async function extractIngestSession(sessionId: string): Promise<SessionExtractResult> {
  return readJson<SessionExtractResult>(
    await apiFetch(`/api/ingest/sessions/${sessionId}/extract`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    }),
  )
}

type RawIngestJob = {
  id: string
  ownerId: string
  timelineId: string
  officialSiteUrl: string
  status: string
  maxPages: number
  candidateCount: number
  metrics?: unknown
  errorMessage?: string | null
  createdAt: string
  updatedAt: string
}

function normalizeIngestJob(row: RawIngestJob): IngestJob {
  return {
    id: row.id,
    ownerId: row.ownerId,
    timelineId: row.timelineId,
    officialSiteUrl: row.officialSiteUrl,
    status: row.status,
    maxPages: row.maxPages,
    candidateCount: row.candidateCount,
    metrics: normalizeBootstrapMetrics(row.metrics),
    errorMessage: row.errorMessage,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}
