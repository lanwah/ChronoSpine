import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { createTimeline, deleteTimeline, listTimelines, updateTimeline } from '../lib/api'
import type { TimelineInput, TimelineListItem } from '../lib/types'
import { DEFAULT_COVER_FROM, DEFAULT_COVER_TO, DEMO_TIMELINE_ID } from '../lib/types'
import { TimelineEditor } from './TimelineEditor'

function formatUpdated(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="#ecfdf5" strokeWidth="2">
        <path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4" />
      </svg>
    </span>
  )
}

export function LibraryPage() {
  const [items, setItems] = useState<TimelineListItem[]>([])
  const [error, setError] = useState('')
  const [editor, setEditor] = useState<'create' | TimelineListItem | null>(null)

  const refresh = async () => {
    const rows = await listTimelines()
    setItems(rows)
    return rows
  }

  useEffect(() => {
    refresh().catch((e) => setError(e instanceof Error ? e.message : '加载失败'))
  }, [])

  const save = async (input: TimelineInput) => {
    if (editor === 'create') await createTimeline(input)
    else if (editor) await updateTimeline(editor.id, input)
    await refresh()
    setEditor(null)
  }

  const remove = async () => {
    if (!editor || editor === 'create') return
    await deleteTimeline(editor.id)
    await refresh()
    setEditor(null)
  }

  return (
    <>
      <header className="app-header">
        <Link className="brand" to="/">
          <BrandMark />
          ChronoSpine
        </Link>
        <nav className="nav-actions">
          <button type="button" className="btn btn-primary" onClick={() => setEditor('create')}>
            新建时间轴
          </button>
        </nav>
      </header>

      <main className="page-home">
        <section className="hero">
          <span className="hero-eyebrow">Vertical timeline · 可追溯</span>
          <h1>
            用脊柱般的时间轴
            <br />
            记录事物如何长成
          </h1>
          <p>
            ChronoSpine 以竖向轴心视图串联重要事件节点，支持多时间轴管理与轴内检索筛选。
          </p>
          <div className="hero-actions">
            <Link className="btn btn-primary" to={`/t/${DEMO_TIMELINE_ID}`}>
              打开演示时间轴
            </Link>
            <button type="button" className="btn btn-ghost" onClick={() => setEditor('create')}>
              新建时间轴
            </button>
          </div>
        </section>

        <section aria-labelledby="library-heading">
          <div className="section-title">
            <h2 id="library-heading">我的时间轴</h2>
            <span className="chip">{items.length} 条</span>
          </div>

          {error ? <p className="empty-state">{error}</p> : null}

          {!error && items.length === 0 ? (
            <p className="empty-state">暂无时间轴，点击「新建时间轴」开始。</p>
          ) : null}

          <div className="timeline-grid">
            {items.map((tl) => {
              const grad = `linear-gradient(135deg, ${tl.coverFrom || DEFAULT_COVER_FROM}, ${tl.coverTo || DEFAULT_COVER_TO})`
              return (
                <article key={tl.id} className="card timeline-card">
                  <Link to={`/t/${tl.id}`} className="timeline-card-link">
                    <div className="timeline-card-cover" style={{ background: grad }} />
                    <div className="timeline-card-body">
                      <h3>{tl.title}</h3>
                      <p>{tl.summary || '暂无简介'}</p>
                      <div className="timeline-card-footer">
                        <span>{tl.nodeCount} 个节点</span>
                        <span>更新 {formatUpdated(tl.updatedAt)}</span>
                      </div>
                    </div>
                  </Link>
                  <div className="timeline-card-actions">
                    <button type="button" className="btn btn-ghost" onClick={() => setEditor(tl)}>
                      编辑
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      </main>

      {editor ? (
        <TimelineEditor
          mode={editor === 'create' ? 'create' : 'edit'}
          item={editor === 'create' ? null : editor}
          onCancel={() => setEditor(null)}
          onSave={save}
          onDelete={editor === 'create' ? undefined : remove}
        />
      ) : null}
    </>
  )
}
