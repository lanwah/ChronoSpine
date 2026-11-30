import { useEffect, useRef, useState } from 'react'

export type IngestMenuAction = 'analyze' | 'url' | 'bootstrap' | 'session'

type Props = {
  onSelect: (action: IngestMenuAction) => void
}

const OPTIONS: Array<{ id: IngestMenuAction; label: string; hint: string }> = [
  { id: 'analyze', label: '智能采集', hint: '地址或话题 → 分析出多条候选' },
  { id: 'url', label: 'URL 采集', hint: '单个页面抽取一条候选' },
  { id: 'bootstrap', label: '官网采集', hint: '站点批量发现历史' },
  { id: 'session', label: '会话采集', hint: '多轮问答后生成节点' },
]

export function IngestMenu({ onSelect }: Props) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className={`ingest-menu${open ? ' is-open' : ''}`} ref={rootRef}>
      <button
        type="button"
        className="btn btn-ghost"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        采集
        <span className="ingest-menu__caret" aria-hidden>
          ▾
        </span>
      </button>
      {open ? (
        <div className="ingest-menu__panel" role="menu">
          {OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="menuitem"
              className="ingest-menu__item"
              onClick={() => {
                setOpen(false)
                onSelect(opt.id)
              }}
            >
              <span className="ingest-menu__item-label">{opt.label}</span>
              <span className="ingest-menu__item-hint">{opt.hint}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
