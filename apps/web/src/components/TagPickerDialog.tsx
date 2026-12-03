import { useEffect, useRef, useState } from 'react'
import { listTimelineTags } from '../lib/api'
import { formatTagInput, parseTagInput } from '../lib/tags'
import type { TagStat } from '../lib/types'

type Props = {
  timelineId: string
  selectedRaw: string
  onClose: () => void
  onApply: (nextRaw: string) => void
}

function sameTag(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

export function TagPickerDialog({ timelineId, selectedRaw, onClose, onApply }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [rows, setRows] = useState<TagStat[]>([])
  const [selected, setSelected] = useState<string[]>(() => parseTagInput(selectedRaw))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setBusy(true)
      setError('')
      try {
        const tags = await listTimelineTags(timelineId)
        if (cancelled) return
        setRows(tags)
        setSelected((prev) => {
          const catalog = new Map(tags.map((t) => [t.name.toLowerCase(), t.name]))
          return prev.map((t) => catalog.get(t.toLowerCase()) ?? t)
        })
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : '加载标签失败')
      } finally {
        if (!cancelled) setBusy(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [timelineId])

  const toggle = (name: string) => {
    setSelected((prev) => {
      if (prev.some((t) => sameTag(t, name))) return prev.filter((t) => !sameTag(t, name))
      return [...prev, name]
    })
  }

  const customSelected = selected.filter((t) => !rows.some((r) => sameTag(r.name, t)))

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div className="modal-header">
        <h2>选择标签</h2>
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
          关闭
        </button>
      </div>
      <div className="modal-grid">
        <p className="field-hint">多选本时间轴已有标签以便复用；也可继续在输入框手写新标签。</p>
        {rows.length === 0 && customSelected.length === 0 ? (
          <p className="empty-state">当前时间轴尚无标签，可在输入框中直接填写。</p>
        ) : (
          <div className="tag-picker-cloud">
            {rows.map((row) => {
              const active = selected.some((t) => sameTag(t, row.name))
              return (
                <button
                  key={row.name}
                  type="button"
                  className={active ? 'is-active' : ''}
                  disabled={busy}
                  onClick={() => toggle(row.name)}
                >
                  <span className="chip">
                    {row.name}
                    <span className="tag-picker-count">{row.nodeCount}</span>
                  </span>
                </button>
              )
            })}
            {customSelected.map((name) => (
              <button
                key={`custom:${name}`}
                type="button"
                className="is-active"
                disabled={busy}
                onClick={() => toggle(name)}
                title="当前输入中的自定义标签"
              >
                <span className="chip">{name}</span>
              </button>
            ))}
          </div>
        )}
        {error ? <p className="form-error">{error}</p> : null}
      </div>
      <div className="modal-footer">
        <div className="btn-group" style={{ marginLeft: 'auto' }}>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            取消
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => onApply(formatTagInput(selected))}
          >
            应用
          </button>
        </div>
      </div>
    </dialog>
  )
}
