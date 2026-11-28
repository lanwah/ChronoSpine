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

export type Timeline = {
  id: string
  title: string
  summary?: string | null
  coverFrom?: string
  coverTo?: string
  rangeStart?: string | null
  rangeEnd?: string | null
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
