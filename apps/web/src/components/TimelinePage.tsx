import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import {
  createNode,
  createProgress,
  deleteNode,
  deleteProgress,
  loadSharedTimeline,
  loadTimeline,
  reorderNode,
  updateNode,
  updateProgress,
} from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatInstant, fromDatetimeLocalValue } from '../lib/datetime'
import { buildExportPayload, downloadTimelineJson } from '../lib/exportJson'
import { filterNodes } from '../lib/filterNodes'
import {
  buildNodeSpineItems,
  buildProgressSpineItems,
  findSpineItemByKey,
  type DrillAxisNode,
} from '../lib/spineItems'
import {
  formatPublisherLabel,
  isThirdPartyOnly,
  latestProgress,
  normalizeSourceRef,
  sortProgressByTime,
} from '../lib/sourceUtils'
import type { EventNode, NavFrame, Timeline, ViewMode } from '../lib/types'
import { DEMO_TIMELINE_ID } from '../lib/types'
import { AnalyzeIngestDialog } from './AnalyzeIngestDialog'
import { BootstrapDialog } from './BootstrapDialog'
import { IngestMenu } from './IngestMenu'
import { NodeEditor, type DraftProgress } from './NodeEditor'
import { IngestDialog } from './IngestDialog'
import { SessionIngestDialog } from './SessionIngestDialog'
import { ShareDialog } from './ShareDialog'
import { SpineTrack } from './SpineTrack'

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="#ecfdf5" strokeWidth="2">
        <path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4" />
      </svg>
    </span>
  )
}

function SourceChip({ refData }: { refData: NonNullable<ReturnType<typeof normalizeSourceRef>> }) {
  const label = formatPublisherLabel(refData)
  if (refData.url) {
    return (
      <a className="source-ref-btn" href={refData.url} target="_blank" rel="noreferrer">
        {label}
      </a>
    )
  }
  return <span className="source-ref-btn source-ref-btn--no-url">{label}</span>
}

export function TimelinePage({ readOnly = false }: { readOnly?: boolean }) {
  const { id, token } = useParams()
  const { user, ready, logout } = useAuth()
  const timelineId = id ?? DEMO_TIMELINE_ID
  const [data, setData] = useState<Timeline | null>(null)
  const [error, setError] = useState('')
  const [sortAsc, setSortAsc] = useState(true)
  const [viewMode, setViewMode] = useState<ViewMode>('sidebar')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [navStack, setNavStack] = useState<NavFrame[]>([{ type: 'main' }])
  const [editor, setEditor] = useState<'create' | 'edit' | null>(null)
  const [shareOpen, setShareOpen] = useState(false)
  const [ingestOpen, setIngestOpen] = useState(false)
  const [bootstrapOpen, setBootstrapOpen] = useState(false)
  const [sessionOpen, setSessionOpen] = useState(false)
  const [analyzeOpen, setAnalyzeOpen] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [phaseFilter, setPhaseFilter] = useState('')
  const [activeTags, setActiveTags] = useState<string[]>([])
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const trackRef = useRef<HTMLDivElement | null>(null)

  const canEdit = !readOnly && !!user && (!!data?.ownerId ? data.ownerId === user.id : true)

  const refresh = async () => {
    const timeline =
      readOnly && token ? await loadSharedTimeline(token) : await loadTimeline(timelineId)
    setData(timeline)
    return timeline
  }

  useEffect(() => {
    if (!readOnly && (!ready || !user)) return
    setError('')
    setData(null)
    refresh().catch((e) => setError(e instanceof Error ? e.message : '加载失败'))
  }, [timelineId, token, readOnly, ready, user])

  const allTags = useMemo(() => {
    if (!data) return [] as string[]
    const set = new Set<string>()
    for (const n of data.nodes) {
      for (const t of n.tags) {
        if (t.trim()) set.add(t)
      }
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'zh'))
  }, [data])

  const nodesSorted = useMemo(() => {
    if (!data) return []
    const list = filterNodes(data.nodes, {
      keyword,
      phaseId: phaseFilter || undefined,
      tags: activeTags,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
    })
    return list.sort((a, b) => {
      const ta = new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime()
      if (ta !== 0) return sortAsc ? ta : -ta
      return sortAsc ? a.sameDayOrder - b.sameDayOrder : b.sameDayOrder - a.sameDayOrder
    })
  }, [data, keyword, phaseFilter, activeTags, dateFrom, dateTo, sortAsc])

  const toggleTag = (tag: string) => {
    setActiveTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]))
  }

  const frame = navStack[navStack.length - 1] ?? { type: 'main' as const }
  const drilled = viewMode === 'drill' && frame.type !== 'main'

  const selectedNode = useMemo(
    () => (data && selectedId ? data.nodes.find((n) => n.id === selectedId) ?? null : null),
    [data, selectedId],
  )

  const drillItems = useMemo(() => {
    if (!data || frame.type === 'main') return [] as DrillAxisNode[]
    if (frame.type === 'node') {
      const node = data.nodes.find((n) => n.id === frame.nodeId)
      return node ? buildNodeSpineItems(node, sortAsc) : []
    }
    const node = data.nodes.find((n) => n.id === frame.nodeId)
    const progress = node?.progress.find((p) => p.id === frame.progressId)
    if (!node || !progress) return []
    return buildProgressSpineItems(node, progress, sortAsc)
  }, [data, frame, sortAsc])

  const setViewModeSafe = (mode: ViewMode) => {
    setViewMode(mode)
    setNavStack([{ type: 'main' }])
    setSelectedKey(null)
  }

  const scrollToNow = () => {
    const el = trackRef.current?.querySelector('.now-marker-row')
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const syncProgressFromDrafts = async (nodeId: string, drafts: DraftProgress[], existing: EventNode) => {
    const keepIds = new Set(drafts.map((d) => d.id).filter(Boolean) as string[])
    for (const old of existing.progress) {
      if (!keepIds.has(old.id)) await deleteProgress(old.id)
    }
    for (let i = 0; i < drafts.length; i += 1) {
      const d = drafts[i]
      if (!d.title.trim() || !d.occurredAt) continue
      const eventSource =
        d.eventSourceLabel.trim() || d.eventSourceUrl.trim()
          ? {
              label: d.eventSourceLabel.trim() || d.eventSourceUrl.trim(),
              publisher: null,
              url: d.eventSourceUrl.trim() || null,
              occurredAt: null,
            }
          : null
      const payload = {
        occurredAt: fromDatetimeLocalValue(d.occurredAt),
        sortOrder: i,
        title: d.title.trim(),
        summary: d.summary.trim() || null,
        eventSource,
        sameTopicEvents: d.sameTopicEvents
          .map((t) => ({
            label: t.label.trim(),
            publisher: (t.publisher ?? '').trim() || null,
            url: (t.url ?? '').trim() || null,
            occurredAt: null,
          }))
          .filter((t) => t.label || t.publisher || t.url),
      }
      if (d.id) await updateProgress(d.id, payload)
      else await createProgress(nodeId, payload)
    }
  }

  if (!readOnly && ready && !user) return <Navigate to="/login" replace />

  if (error) {
    return (
      <main className="page-home">
        <p className="empty-state">{error}</p>
        <p className="empty-state">
          <Link to="/">返回库页</Link>
        </p>
      </main>
    )
  }

  if (!data || (!readOnly && !ready)) {
    return (
      <main className="page-home">
        <p className="empty-state">正在加载…</p>
      </main>
    )
  }

  const renderSidebarMini = (node: EventNode) => {
    const sorted = sortProgressByTime(node.progress || [])
    const latest = sorted.length ? sorted[sorted.length - 1] : null
    const earlier = sorted.length > 1 ? sorted.slice(0, -1) : []
    const src = normalizeSourceRef(node.eventSource)
    const thirdParty = isThirdPartyOnly(node)

    const metaRows = (
      <>
        <div className="ctx-tl__item ctx-tl__item--source">
          <div className="ctx-tl__rail" aria-hidden="true">
            <span className="ctx-tl__dot ctx-tl__dot--source" />
          </div>
          <div className="ctx-tl__body">
            <div className="ctx-tl__kind">事件源</div>
            {thirdParty ? <span className="badge-third-party-only">仅第三方报道</span> : null}
            {src ? <SourceChip refData={src} /> : <span className="text-muted">暂无官方事件源</span>}
          </div>
        </div>
        <div className="ctx-tl__item ctx-tl__item--same-topic">
          <div className="ctx-tl__rail" aria-hidden="true">
            <span className="ctx-tl__dot" />
          </div>
          <div className="ctx-tl__body">
            <div className="ctx-tl__kind">同题事件</div>
            <div className="same-topic-wrap">
              {(node.sameTopicEvents ?? []).length
                ? node.sameTopicEvents.map((t, i) => {
                    const n = normalizeSourceRef(t)
                    return n ? <SourceChip key={`${n.label}-${i}`} refData={n} /> : null
                  })
                : <span className="text-muted">暂无同题报道</span>}
            </div>
          </div>
        </div>
      </>
    )

    const progressRow = (p: (typeof sorted)[number], kindLabel: string, isLatest: boolean) => (
      <div
        className={`ctx-tl__item ctx-tl__item--progress${isLatest ? ' ctx-tl__item--latest' : ''}`}
        key={p.id}
      >
        <div className="ctx-tl__rail" aria-hidden="true">
          <span className={`ctx-tl__dot${isLatest ? ' ctx-tl__dot--latest' : ''}`} />
        </div>
        <div className="ctx-tl__body">
          <div className="ctx-tl__kind">{kindLabel}</div>
          <time className="ctx-tl__time">{formatInstant(p.occurredAt)}</time>
          <div className="ctx-tl__title">{p.title}</div>
          {p.summary ? <p className="ctx-tl__summary">{p.summary}</p> : null}
        </div>
      </div>
    )

    const progressRows = sortAsc ? (
      <>
        {earlier.map((p) => progressRow(p, '事件进展', false))}
        {latest ? progressRow(latest, '最新进展', true) : null}
      </>
    ) : (
      <>
        {latest ? progressRow(latest, '最新进展', true) : null}
        {[...earlier].reverse().map((p) => progressRow(p, '事件进展', false))}
      </>
    )

    return (
      <section className="detail-section">
        <h4 className="detail-section-title">节点小时间轴</h4>
        <div className="node-context-timeline" aria-label="节点小时间轴">
          {sortAsc ? (
            <>
              {metaRows}
              {progressRows}
            </>
          ) : (
            <>
              {progressRows}
              {metaRows}
            </>
          )}
        </div>
      </section>
    )
  }

  const renderNodeDetail = (node: EventNode) => {
    const src = normalizeSourceRef(node.eventSource)
    const latest = latestProgress(node.progress)
    return (
      <>
        <div className="detail-meta">
          {formatInstant(node.occurredAt)}
          {isThirdPartyOnly(node) ? (
            <>
              {' · '}
              <span className="badge-third-party-only">仅第三方报道</span>
            </>
          ) : null}
        </div>
        <h3>{node.title}</h3>
        {node.description || node.summary ? (
          <div className="detail-body">{node.description || node.summary}</div>
        ) : null}
        {node.tags.length ? (
          <div className="node-tags" style={{ marginTop: '0.75rem' }}>
            {node.tags.map((t) => (
              <span className="chip" key={t}>
                {t}
              </span>
            ))}
          </div>
        ) : null}
        {src ? (
          <section className="detail-section">
            <h4 className="detail-section-title">事件源</h4>
            <SourceChip refData={src} />
          </section>
        ) : null}
        {node.sameTopicEvents?.length ? (
          <section className="detail-section">
            <h4 className="detail-section-title">同题事件</h4>
            <div className="same-topic-wrap">
              {node.sameTopicEvents.map((t, i) => {
                const n = normalizeSourceRef(t)
                return n ? <SourceChip key={`${n.label}-${i}`} refData={n} /> : null
              })}
            </div>
          </section>
        ) : null}
        {latest ? (
          <section className="detail-section">
            <h4 className="detail-section-title">最新进展</h4>
            <p>
              <strong>{latest.title}</strong>
              <br />
              <span className="text-muted">{formatInstant(latest.occurredAt)}</span>
            </p>
          </section>
        ) : null}
        {viewMode === 'sidebar' ? renderSidebarMini(node) : null}
        {viewMode === 'drill' ? (
          <section className="detail-section">
            <h4 className="detail-section-title">进展列表</h4>
            {sortProgressByTime(node.progress).map((p) => (
              <div key={p.id} style={{ marginBottom: '0.65rem' }}>
                <strong>{p.title}</strong>
                <div className="text-muted">{formatInstant(p.occurredAt)}</div>
              </div>
            ))}
            {!node.progress.length ? <p className="text-muted">暂无进展</p> : null}
          </section>
        ) : null}
        {canEdit ? (
          <div className="detail-actions">
            <div className="detail-actions__group">
              <button type="button" className="btn btn-ghost" onClick={() => void reorderNode(node.id, 'up').then(refresh)}>
                同日上移
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => void reorderNode(node.id, 'down').then(refresh)}>
                同日下移
              </button>
            </div>
            <div className="detail-actions__group detail-actions__group--end">
              <button type="button" className="btn btn-ghost" onClick={() => setEditor('edit')}>
                编辑
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={async () => {
                  if (!confirm(`删除「${node.title}」？`)) return
                  await deleteNode(node.id)
                  setSelectedId(null)
                  await refresh()
                }}
              >
                删除
              </button>
            </div>
          </div>
        ) : null}
      </>
    )
  }

  const renderSpineItemDetail = (item: DrillAxisNode) => {
    const ref = item.payload.ref ? normalizeSourceRef(item.payload.ref) : null
    return (
      <>
        <div className="detail-meta">
          {item.kindLabel}
          {item.occurredAt ? ` · ${formatInstant(item.occurredAt)}` : ''}
          {item.thirdPartyOnly ? (
            <>
              {' · '}
              <span className="badge-third-party-only">仅第三方报道</span>
            </>
          ) : null}
        </div>
        <h3>{item.title}</h3>
        {item.summary ? <div className="detail-body">{item.summary}</div> : null}
        {ref ? (
          <section className="detail-section">
            <h4 className="detail-section-title">链接</h4>
            <SourceChip refData={ref} />
          </section>
        ) : null}
      </>
    )
  }

  let detailBody: ReactNode
  if (viewMode === 'sidebar') {
    detailBody = selectedNode ? (
      renderNodeDetail(selectedNode)
    ) : (
      <p className="empty-state">选择时间轴上的节点查看详情</p>
    )
  } else if (frame.type === 'main') {
    detailBody = selectedNode ? (
      renderNodeDetail(selectedNode)
    ) : (
      <p className="empty-state">选择时间轴上的节点查看详情</p>
    )
  } else if (selectedKey) {
    const item = findSpineItemByKey(drillItems, selectedKey)
    detailBody = item ? renderSpineItemDetail(item) : <p className="empty-state">条目不存在</p>
  } else if (frame.type === 'node') {
    const node = data.nodes.find((n) => n.id === frame.nodeId)
    detailBody = node ? renderNodeDetail(node) : <p className="empty-state">节点不存在</p>
  } else {
    detailBody = <p className="empty-state">选择条目查看详情</p>
  }

  return (
    <>
      {readOnly ? (
        <div className="share-banner">
          只读分享视图 · 链接 <strong>/s/{token}</strong> · 不可编辑
        </div>
      ) : null}
      <header className="app-header">
        <Link className="brand" to="/">
          <BrandMark />
          ChronoSpine
        </Link>
        <nav className="nav-actions">
          {readOnly ? (
            user && data.ownerId === user.id ? (
              <Link className="btn btn-ghost" to={`/t/${data.id}`}>
                返回编辑视图
              </Link>
            ) : (
              <Link className="btn btn-ghost" to="/">
                返回首页
              </Link>
            )
          ) : canEdit ? (
            <>
              {user ? <span className="nav-user">{user.displayName}</span> : null}
              <button type="button" className="btn btn-ghost" onClick={logout}>
                退出
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => downloadTimelineJson(buildExportPayload(data))}
              >
                导出 JSON
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setShareOpen(true)}>
                分享
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setIngestOpen(true)}>
                候选池
              </button>
              <IngestMenu
                onSelect={(action) => {
                  if (action === 'analyze') setAnalyzeOpen(true)
                  else if (action === 'url') setIngestOpen(true)
                  else if (action === 'bootstrap') setBootstrapOpen(true)
                  else setSessionOpen(true)
                }}
              />
              <button type="button" className="btn btn-primary" onClick={() => setEditor('create')}>
                添加节点
              </button>
            </>
          ) : (
            <>
              <span className="nav-user">无编辑权限</span>
              <Link className="btn btn-ghost" to="/">
                返回库页
              </Link>
            </>
          )}
        </nav>
      </header>

      <div className="timeline-shell">
        <aside className={`timeline-sidebar${sidebarOpen ? ' is-open' : ''}${drilled ? ' is-drill-locked' : ''}`}>
          <h2>{data.title}</h2>
          <p className="meta">{data.summary}</p>
          {data.rangeStart || data.rangeEnd ? (
            <p className="meta">
              起止 {data.rangeStart ?? '…'} — {data.rangeEnd ?? '至今'}
            </p>
          ) : null}
          {drilled ? (
            <p className="filter-drill-hint">下钻浏览中，返回主时间轴后可筛选</p>
          ) : null}
          <div className="filter-stack">
            <div className="field">
              <label htmlFor="filter-keyword">搜索节点</label>
              <input
                className="input"
                id="filter-keyword"
                type="search"
                placeholder="标题、摘要或标签"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                disabled={drilled}
              />
            </div>
            <div className="field">
              <label htmlFor="filter-phase">阶段</label>
              <select
                className="select"
                id="filter-phase"
                value={phaseFilter}
                onChange={(e) => setPhaseFilter(e.target.value)}
                disabled={drilled}
              >
                <option value="">全部阶段</option>
                {data.phases.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <span className="field-label">时间范围</span>
              <div className="field-row-2">
                <input
                  className="input"
                  type="date"
                  aria-label="起始日期"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  disabled={drilled}
                />
                <input
                  className="input"
                  type="date"
                  aria-label="结束日期"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  disabled={drilled}
                />
              </div>
            </div>
            <div>
              <span className="field-label">标签筛选</span>
              <div className="tag-cloud">
                {allTags.length === 0 ? (
                  <span className="meta">暂无标签</span>
                ) : (
                  allTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      className={activeTags.includes(tag) ? 'is-active' : ''}
                      disabled={drilled}
                      onClick={() => toggleTag(tag)}
                    >
                      <span className="chip">{tag}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </aside>

        <section className="timeline-main" aria-label="竖向时间轴">
          <div className="toolbar">
            <div className="toolbar-group">
              <span className="chip">
                {nodesSorted.length === data.nodes.length
                  ? `${data.nodes.length} 节点`
                  : `筛选 ${nodesSorted.length} / ${data.nodes.length} 节点`}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-icon-only"
                onClick={() => setSidebarOpen((v) => !v)}
              >
                筛选
              </button>
            </div>
            <div className="toolbar-group">
              <div className="view-mode-toggle" role="group" aria-label="浏览模式">
                <button
                  type="button"
                  className={`view-mode-toggle__btn${viewMode === 'sidebar' ? ' is-active' : ''}`}
                  aria-pressed={viewMode === 'sidebar'}
                  onClick={() => setViewModeSafe('sidebar')}
                >
                  侧栏子轴
                </button>
                <button
                  type="button"
                  className={`view-mode-toggle__btn${viewMode === 'drill' ? ' is-active' : ''}`}
                  aria-pressed={viewMode === 'drill'}
                  onClick={() => setViewModeSafe('drill')}
                >
                  主轴下钻
                </button>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon-only"
                onClick={() => setDetailOpen((v) => !v)}
              >
                详情
              </button>
              <button type="button" className="btn btn-ghost" onClick={scrollToNow}>
                定位至今
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                aria-pressed={sortAsc}
                onClick={() => setSortAsc((v) => !v)}
              >
                {sortAsc ? '时间正序' : '时间倒序'}
              </button>
            </div>
          </div>

          {drilled ? (
            <nav className="spine-nav-context" aria-label="下钻导航">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setNavStack((stack) => (stack.length > 1 ? stack.slice(0, -1) : stack))
                  setSelectedKey(null)
                }}
              >
                返回
              </button>
              <ol className="spine-breadcrumb">
                {navStack.map((f, i) => (
                  <li key={i}>
                    {i === navStack.length - 1 ? (
                      <span className="spine-breadcrumb__current">
                        {f.type === 'main' ? data.title : f.title}
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="spine-breadcrumb__link"
                        onClick={() => {
                          setNavStack((stack) => stack.slice(0, i + 1))
                          setSelectedKey(null)
                        }}
                      >
                        {f.type === 'main' ? data.title : f.title}
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}

          {!drilled && nodesSorted.length === 0 ? (
            <p className="empty-state">无匹配节点，请调整关键词、标签、阶段或时间范围</p>
          ) : null}
          <SpineTrack
            nodes={nodesSorted}
            phases={data.phases}
            sortAsc={sortAsc}
            viewMode={viewMode}
            selectedId={selectedId}
            selectedKey={selectedKey}
            drillItems={drillItems}
            drilled={drilled}
            trackRef={trackRef}
            onSelectNode={(nid) => {
              setSelectedId(nid)
              setSelectedKey(null)
              setDetailOpen(true)
            }}
            onDrillNode={(node) => {
              setNavStack((stack) => [...stack, { type: 'node', nodeId: node.id, title: node.title }])
              setSelectedId(node.id)
              setSelectedKey(null)
            }}
            onSelectSpineKey={(key) => {
              setSelectedKey(key)
              setDetailOpen(true)
            }}
            onDrillSpineItem={(item) => {
              if (item.kind !== 'progress' && item.kind !== 'latestProgress') return
              const progress = item.payload.progress
              if (!progress) return
              setNavStack((stack) => [
                ...stack,
                {
                  type: 'progress',
                  nodeId: item.payload.node.id,
                  progressId: progress.id,
                  title: progress.title,
                },
              ])
              setSelectedKey(null)
            }}
          />
        </section>

        <aside className={`timeline-detail${detailOpen ? ' is-open' : ''}`} aria-live="polite">
          {detailBody}
        </aside>
      </div>

      {canEdit && editor ? (
        <NodeEditor
          mode={editor}
          node={editor === 'edit' ? selectedNode : null}
          timelineId={data.id}
          phases={data.phases}
          onPhasesChanged={refresh}
          onCancel={() => setEditor(null)}
          onDelete={
            editor === 'edit' && selectedNode
              ? async () => {
                  await deleteNode(selectedNode.id)
                  setSelectedId(null)
                  setEditor(null)
                  await refresh()
                }
              : undefined
          }
          onSave={async (input, progressDrafts) => {
            if (editor === 'create') {
              const created = (await createNode(data.id, input)) as { id: string }
              const latest = await refresh()
              const node = latest.nodes.find((n) => n.id === created.id)
              if (node) await syncProgressFromDrafts(node.id, progressDrafts, { ...node, progress: [] })
              setSelectedId(created.id)
            } else if (selectedNode) {
              await updateNode(selectedNode.id, input)
              await syncProgressFromDrafts(selectedNode.id, progressDrafts, selectedNode)
            }
            setEditor(null)
            await refresh()
          }}
        />
      ) : null}

      {canEdit && shareOpen ? (
        <ShareDialog timelineId={data.id} onClose={() => setShareOpen(false)} />
      ) : null}

      {canEdit && ingestOpen ? (
        <IngestDialog
          timelineId={data.id}
          onClose={() => setIngestOpen(false)}
          onChanged={async () => {
            await refresh()
          }}
        />
      ) : null}

      {canEdit && bootstrapOpen ? (
        <BootstrapDialog
          timelineId={data.id}
          onClose={() => setBootstrapOpen(false)}
          onChanged={async () => {
            await refresh()
          }}
        />
      ) : null}

      {canEdit && sessionOpen ? (
        <SessionIngestDialog
          timelineId={data.id}
          onClose={() => setSessionOpen(false)}
          onExtracted={async () => {
            await refresh()
          }}
          onOpenCandidates={() => {
            setSessionOpen(false)
            setIngestOpen(true)
          }}
        />
      ) : null}

      {canEdit && analyzeOpen ? (
        <AnalyzeIngestDialog
          timelineId={data.id}
          onClose={() => setAnalyzeOpen(false)}
          onDone={async () => {
            await refresh()
          }}
          onOpenCandidates={() => {
            setAnalyzeOpen(false)
            setIngestOpen(true)
          }}
        />
      ) : null}
    </>
  )
}
