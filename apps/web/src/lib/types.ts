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
  phases: Phase[]
  nodes: EventNode[]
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
