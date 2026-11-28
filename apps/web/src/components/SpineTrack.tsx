import type { ReactNode, RefObject } from 'react'
import type { EventNode, Phase, ViewMode } from '../lib/types'
import type { DrillAxisNode } from '../lib/spineItems'
import { formatInstant, nowInsertAfterIndex } from '../lib/datetime'
import { hasDrillAxisChildren, isThirdPartyOnly, latestProgress } from '../lib/sourceUtils'

type AxisView = {
  key: string
  dateHtml: string
  title: string
  summary?: string | null
  tags: string[]
  importance: string
  thirdPartyOnly: boolean
  latestProgressTitle: string | null
  selected: boolean
  drillable: boolean
  onClick: () => void
  onDoubleClick?: () => void
}

function AxisNodeRow({ view, index }: { view: AxisView; index: number }) {
  const side = index % 2 === 0 ? 'node-row--right' : 'node-row--left'
  const dotClass = [
    view.importance === 'milestone' ? 'node-dot--milestone' : '',
    view.drillable ? 'node-dot--drillable' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <article className={`node-row ${side}${view.drillable ? ' node-row--drillable' : ''}`}>
      <div className="node-card-wrap">
        <div
          className={`node-card card${view.selected ? ' is-selected' : ''}${view.drillable ? ' node-card--drillable' : ''}`}
          role="button"
          tabIndex={0}
          title={view.drillable ? '双击进入子事件轴' : undefined}
          onClick={view.onClick}
          onDoubleClick={view.onDoubleClick}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              view.onClick()
            }
          }}
        >
          <div className="node-date">
            {view.dateHtml}{' '}
            {view.thirdPartyOnly ? (
              <span className="badge-third-party-only badge-third-party-only--compact">仅第三方</span>
            ) : null}
            {view.drillable ? (
              <span className="badge-drillable" title="双击进入子事件轴">
                <span className="badge-drillable__glyph" aria-hidden="true" />
                可下钻
              </span>
            ) : null}
          </div>
          <h4 className="node-title">{view.title}</h4>
          {view.summary ? <p className="node-summary">{view.summary}</p> : null}
          {view.latestProgressTitle ? (
            <p className="node-progress-hint">
              <span className="node-progress-hint__label">最新进展</span>
              {view.latestProgressTitle}
            </p>
          ) : null}
          {view.tags.length ? (
            <div className="node-tags">
              {view.tags.map((t) => (
                <span className="chip chip--muted" key={t}>
                  {t}
                </span>
              ))}
            </div>
          ) : null}
          {view.drillable ? (
            <p className="node-drill-hint">
              <span className="node-drill-hint__glyph" aria-hidden="true" />
              双击进入子事件
            </p>
          ) : null}
        </div>
      </div>
      <div className="node-spine-cell">
        <div className="node-connector" aria-hidden="true">
          <span className="node-connector__line" />
          <span className="node-connector__chevron" />
        </div>
        <div className={`node-dot${dotClass ? ` ${dotClass}` : ''}`} />
      </div>
    </article>
  )
}

function NowMarker() {
  return (
    <div className="now-marker-row">
      <div className="now-marker-hub">
        <span className="now-marker-ring" aria-hidden="true" />
        <span className="now-marker-core" aria-hidden="true" />
      </div>
      <div className="now-marker-caption">
        <span className="now-marker-label">此刻</span>
        <span className="now-marker-time">{formatInstant(new Date().toISOString())}</span>
      </div>
    </div>
  )
}

function PhaseHeader({ phase }: { phase?: Phase }) {
  if (!phase) return null
  const token = phase.colorToken || 'teal'
  return (
    <div className={`phase-header phase-header--${token}`}>
      <span>{phase.name}</span>
    </div>
  )
}

type Props = {
  nodes: EventNode[]
  phases: Phase[]
  sortAsc: boolean
  viewMode: ViewMode
  selectedId: string | null
  selectedKey: string | null
  drillItems: DrillAxisNode[]
  drilled: boolean
  onSelectNode: (id: string) => void
  onDrillNode: (node: EventNode) => void
  onSelectSpineKey: (key: string) => void
  onDrillSpineItem: (item: DrillAxisNode) => void
  trackRef?: RefObject<HTMLDivElement | null>
}

export function SpineTrack({
  nodes,
  phases,
  sortAsc,
  viewMode,
  selectedId,
  selectedKey,
  drillItems,
  drilled,
  onSelectNode,
  onDrillNode,
  onSelectSpineKey,
  onDrillSpineItem,
  trackRef,
}: Props) {
  const phaseMap = Object.fromEntries(phases.map((p) => [p.id, p]))

  if (drilled) {
    return (
      <div className="spine-track" ref={trackRef}>
        <div className="spine-line" aria-hidden="true" />
        {!drillItems.length ? (
          <p className="empty-state" style={{ textAlign: 'center', padding: '3rem 0' }}>
            该层暂无条目。
          </p>
        ) : (
          drillItems.map((item, index) => (
            <AxisNodeRow
              key={item.key}
              index={index}
              view={{
                key: item.key,
                dateHtml: item.occurredAt
                  ? `${item.approximate ? '约 ' : ''}${formatInstant(item.occurredAt)}`
                  : '—',
                title: item.title,
                summary: item.summary,
                tags: item.tags,
                importance: item.importance,
                thirdPartyOnly: item.thirdPartyOnly,
                latestProgressTitle: item.latestProgressTitle,
                selected: selectedKey === item.key,
                drillable: item.drillable,
                onClick: () => onSelectSpineKey(item.key),
                onDoubleClick: item.drillable ? () => onDrillSpineItem(item) : undefined,
              }}
            />
          ))
        )}
      </div>
    )
  }

  const insertAfter = nowInsertAfterIndex(nodes, sortAsc)
  const rows: ReactNode[] = []

  nodes.forEach((node, index) => {
    const phaseStarts = index === 0 || node.phaseId !== nodes[index - 1]?.phaseId
    const phaseEnds = index === nodes.length - 1 || node.phaseId !== nodes[index + 1]?.phaseId
    if (sortAsc && phaseStarts) {
      rows.push(<PhaseHeader key={`ph-start-${node.phaseId}-${index}`} phase={phaseMap[node.phaseId ?? '']} />)
    }
    if (insertAfter === -1 && index === 0) {
      rows.push(<NowMarker key="now-before" />)
    }
    const latest = latestProgress(node.progress)
    rows.push(
      <AxisNodeRow
        key={node.id}
        index={index}
        view={{
          key: node.id,
          dateHtml: formatInstant(node.occurredAt),
          title: node.title,
          summary: node.summary,
          tags: node.tags ?? [],
          importance: node.importance,
          thirdPartyOnly: isThirdPartyOnly(node) && !node.eventSource,
          latestProgressTitle: latest?.title ?? null,
          selected: selectedId === node.id,
          drillable: viewMode === 'drill' && hasDrillAxisChildren(node),
          onClick: () => onSelectNode(node.id),
          onDoubleClick:
            viewMode === 'drill' && hasDrillAxisChildren(node) ? () => onDrillNode(node) : undefined,
        }}
      />,
    )
    if (index === insertAfter && insertAfter >= 0) {
      rows.push(<NowMarker key={`now-after-${index}`} />)
    }
    if (!sortAsc && phaseEnds) {
      rows.push(<PhaseHeader key={`ph-end-${node.phaseId}-${index}`} phase={phaseMap[node.phaseId ?? '']} />)
    }
  })

  if (!nodes.length) {
    rows.push(<NowMarker key="now-empty" />)
    rows.push(
      <p key="empty" className="empty-state" style={{ textAlign: 'center', padding: '3rem 0' }}>
        暂无节点。
      </p>,
    )
  }

  return (
    <div className="spine-track" ref={trackRef}>
      <div className="spine-line" aria-hidden="true" />
      {rows}
    </div>
  )
}
