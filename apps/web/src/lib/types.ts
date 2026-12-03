export type SourceRef = {
  label: string
  publisher?: string | null
  url?: string | null
  occurredAt?: string | null
}

export type ProgressItem = {
  id: string
  nodeId?: string
  occurredAt: string
  sortOrder: number
  title: string
  summary?: string | null
  eventSource?: SourceRef | null
  sameTopicEvents: SourceRef[]
}

export type EventNode = {
  id: string
  timelineId?: string
  phaseId?: string | null
  occurredAt: string
  sameDayOrder: number
  title: string
  summary?: string | null
  description?: string | null
  importance: string
  tags: string[]
  eventSource?: SourceRef | null
  sameTopicEvents: SourceRef[]
  progress: ProgressItem[]
}

export type Phase = {
  id: string
  name: string
  sortOrder: number
  colorToken: string
}

export type PhaseWithStats = Phase & {
  nodeCount: number
}

export type TagStat = {
  name: string
  nodeCount: number
}

export type PhaseInput = {
  name: string
  colorToken?: string | null
}

export type Visibility = 'private' | 'public' | 'unlisted'

export type Timeline = {
  id: string
  title: string
  summary?: string | null
  coverFrom?: string
  coverTo?: string
  rangeStart?: string | null
  rangeEnd?: string | null
  visibility?: Visibility
  ownerId?: string
  createdAt?: string
  updatedAt?: string
  phases: Phase[]
  nodes: EventNode[]
}

export type TimelineListItem = {
  id: string
  title: string
  summary?: string | null
  coverFrom: string
  coverTo: string
  rangeStart?: string | null
  rangeEnd?: string | null
  visibility: Visibility
  ownerId: string
  createdAt: string
  updatedAt: string
  nodeCount: number
}

export type TimelineInput = {
  title: string
  summary: string | null
  coverFrom: string
  coverTo: string
  rangeStart: string | null
  rangeEnd: string | null
  visibility: Visibility
}

export type AuthUser = {
  id: string
  email: string
  displayName: string
  createdAt: string
}

export type AuthResponse = {
  token: string
  user: AuthUser
}

export type IngestEvidence = {
  snippet: string
  locator?: string | null
  url?: string | null
}

export type DedupeMatch = {
  kind: 'exact' | 'same_topic' | string
  targetType: 'node' | 'candidate' | string
  targetId: string
  title?: string | null
  sourceUrl?: string | null
  score: number
  fingerprint?: string | null
}

export type IngestCandidate = {
  id: string
  timelineId: string
  sourceUrl: string
  sourceType: string
  publishedAtRaw?: string | null
  publishedAtNormalized?: string | null
  proposedTitle?: string | null
  proposedSummary?: string | null
  proposedDescription?: string | null
  proposedTags: string[]
  evidenceSnippets: IngestEvidence[]
  confidence: number
  extractionVersion: string
  dedupeFingerprint?: string | null
  dedupeMatches?: DedupeMatch[]
  ingestStatus: 'candidate' | 'confirmed' | 'rejected'
  createdNodeId?: string | null
  createdAt: string
  updatedAt: string
}

export type IngestJobStatus = 'queued' | 'running' | 'completed' | 'failed'

export type BootstrapFailure = {
  url: string
  error: string
}

export type BootstrapJobMetrics = {
  discovered: number
  processed: number
  created: number
  skipped: number
  failed: number
  failures: BootstrapFailure[]
}

export type IngestJob = {
  id: string
  ownerId: string
  timelineId: string
  officialSiteUrl: string
  status: IngestJobStatus | string
  maxPages: number
  candidateCount: number
  metrics: BootstrapJobMetrics | null
  errorMessage?: string | null
  createdAt: string
  updatedAt: string
}

export type IngestSessionMessage = {
  id: string
  role: string
  content: string
  createdAt: string
}

export type IngestSession = {
  id: string
  ownerId: string
  timelineId: string
  topic?: string | null
  status: 'active' | 'closed' | string
  messages: IngestSessionMessage[]
  createdAt: string
  updatedAt: string
}

export type SessionExtractResult = {
  sessionId: string
  createdCount: number
  candidates: IngestCandidate[]
}

export type AnalyzeIngestResult = {
  createdCount: number
  candidates: IngestCandidate[]
}

export type ShareLinkInfo = {
  token: string
  urlPath: string
  readOnly: boolean
  expiresAt?: string | null
  createdAt: string
}

export type ViewMode = 'sidebar' | 'drill'

export type NavFrame =
  | { type: 'main' }
  | { type: 'node'; nodeId: string; title: string }
  | { type: 'progress'; nodeId: string; progressId: string; title: string }

export type NodeInput = {
  phaseId: string | null
  occurredAt: string
  sameDayOrder: number
  title: string
  summary: string | null
  description: string | null
  importance: string
  tags: string[]
  eventSource: SourceRef | null
  sameTopicEvents: SourceRef[]
}

export type ProgressInput = {
  occurredAt: string
  sortOrder: number
  title: string
  summary: string | null
  eventSource: SourceRef | null
  sameTopicEvents: SourceRef[]
}

export const DEMO_TIMELINE_ID = 'tl-deepseek-demo'
export const DEFAULT_COVER_FROM = '#0d9488'
export const DEFAULT_COVER_TO = '#1e3a5f'

export const VISIBILITY_LABELS: Record<Visibility, string> = {
  private: '私有',
  unlisted: '不公开链接',
  public: '公开（目录后续）',
}
