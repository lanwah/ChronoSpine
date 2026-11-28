import type { EventNode, ProgressItem, SourceRef } from './types'
import {
  formatPublisherLabel,
  hasDrillAxisChildren,
  isApproximateSourceTime,
  isThirdPartyOnly,
  latestProgress,
  normalizeSourceRef,
  normalizeSameTopicEvents,
  resolveSourceAt,
  sortProgressByTime,
} from './sourceUtils'

export type DrillAxisNode = {
  key: string
  occurredAt: string | null
  approximate: boolean
  title: string
  summary: string
  tags: string[]
  importance: string
  thirdPartyOnly: boolean
  latestProgressTitle: string | null
  drillable: boolean
  kind: 'source' | 'sameTopic' | 'progress' | 'latestProgress'
  kindLabel: string
  payload: {
    node: EventNode
    progress?: ProgressItem
    ref?: SourceRef
  }
}

const KIND_ORDER: Record<string, number> = {
  source: 0,
  sameTopic: 1,
  progress: 2,
  latestProgress: 3,
}

function instantMs(value: string | null | undefined) {
  if (!value) return 0
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? 0 : d.getTime()
}

export function compareSpineItems(a: DrillAxisNode, b: DrillAxisNode, sortAsc = true) {
  const ta = instantMs(a.occurredAt)
  const tb = instantMs(b.occurredAt)
  if (ta !== tb) return sortAsc ? ta - tb : tb - ta
  return (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9)
}

function makeDrillAxisNode(fields: DrillAxisNode): DrillAxisNode {
  return fields
}

function pushSourceItem(
  items: DrillAxisNode[],
  keyPrefix: string,
  ref: SourceRef | null | undefined,
  fallbackAt: string,
  scope: { node: EventNode; progress?: ProgressItem },
) {
  const normalized = normalizeSourceRef(ref)
  if (!normalized) return
  items.push(
    makeDrillAxisNode({
      key: keyPrefix,
      kind: 'source',
      kindLabel: '事件源',
      occurredAt: resolveSourceAt(normalized, fallbackAt),
      approximate: isApproximateSourceTime(ref),
      title: formatPublisherLabel(normalized),
      summary: normalized.url ? '官方来源' : '官方来源（无链接）',
      tags: ['事件源'],
      importance: 'normal',
      thirdPartyOnly: false,
      latestProgressTitle: null,
      drillable: false,
      payload: { ...scope, ref: normalized },
    }),
  )
}

function pushSameTopicItems(
  items: DrillAxisNode[],
  keyPrefix: string,
  list: SourceRef[] | null | undefined,
  fallbackAt: string,
  scope: { node: EventNode; progress?: ProgressItem },
) {
  normalizeSameTopicEvents(list).forEach((ref, i) => {
    items.push(
      makeDrillAxisNode({
        key: `${keyPrefix}:${i}`,
        kind: 'sameTopic',
        kindLabel: '同题事件',
        occurredAt: resolveSourceAt(ref, fallbackAt),
        approximate: isApproximateSourceTime(ref),
        title: formatPublisherLabel(ref),
        summary: ref.publisher || '第三方报道',
        tags: ['同题事件'],
        importance: 'normal',
        thirdPartyOnly: false,
        latestProgressTitle: null,
        drillable: false,
        payload: { ...scope, ref },
      }),
    )
  })
}

export function buildNodeSpineItems(node: EventNode, sortAsc = true) {
  const items: DrillAxisNode[] = []
  const fallbackAt = node.occurredAt
  const latest = latestProgress(node.progress)

  if (node.eventSource) {
    pushSourceItem(items, `source:${node.id}:main`, node.eventSource, fallbackAt, { node })
  }
  pushSameTopicItems(items, `same-topic:${node.id}`, node.sameTopicEvents, fallbackAt, { node })

  sortProgressByTime(node.progress || []).forEach((progress) => {
    const isLatest = latest != null && progress.id === latest.id
    items.push(
      makeDrillAxisNode({
        key: `progress:${node.id}:${progress.id}`,
        kind: isLatest ? 'latestProgress' : 'progress',
        kindLabel: isLatest ? '最新进展' : '事件进展',
        occurredAt: progress.occurredAt,
        approximate: false,
        title: progress.title,
        summary: progress.summary || '',
        tags: [isLatest ? '最新进展' : '事件进展'],
        importance: isLatest ? 'milestone' : 'normal',
        thirdPartyOnly: isThirdPartyOnly(progress) && !progress.eventSource,
        latestProgressTitle: null,
        drillable: hasDrillAxisChildren(progress),
        payload: { node, progress },
      }),
    )
  })

  return items.sort((a, b) => compareSpineItems(a, b, sortAsc))
}

export function buildProgressSpineItems(
  node: EventNode,
  progressItem: ProgressItem,
  sortAsc = true,
) {
  const items: DrillAxisNode[] = []
  const fallbackAt = progressItem.occurredAt
  if (progressItem.eventSource) {
    pushSourceItem(items, `source:${node.id}:${progressItem.id}:main`, progressItem.eventSource, fallbackAt, {
      node,
      progress: progressItem,
    })
  }
  pushSameTopicItems(
    items,
    `same-topic:${node.id}:${progressItem.id}`,
    progressItem.sameTopicEvents,
    fallbackAt,
    { node, progress: progressItem },
  )
  return items.sort((a, b) => compareSpineItems(a, b, sortAsc))
}

export function findSpineItemByKey(items: DrillAxisNode[], key: string) {
  return items.find((item) => item.key === key) ?? null
}
