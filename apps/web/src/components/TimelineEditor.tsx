import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { TimelineInput, TimelineListItem, Visibility } from '../lib/types'
import { DEFAULT_COVER_FROM, DEFAULT_COVER_TO, VISIBILITY_LABELS } from '../lib/types'

type Props = {
  mode: 'create' | 'edit'
  item?: TimelineListItem | null
  onCancel: () => void
  onSave: (input: TimelineInput) => Promise<void>
  onDelete?: () => Promise<void>
}

function toDateInput(value?: string | null) {
  if (value == null || value === '') return ''
  return value.slice(0, 10)
}

export function TimelineEditor({ mode, item, onCancel, onSave, onDelete }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [title, setTitle] = useState(item?.title ?? '')
  const [summary, setSummary] = useState(item?.summary ?? '')
  const [coverFrom, setCoverFrom] = useState(item?.coverFrom ?? DEFAULT_COVER_FROM)
  const [coverTo, setCoverTo] = useState(item?.coverTo ?? DEFAULT_COVER_TO)
  const [rangeStart, setRangeStart] = useState(toDateInput(item?.rangeStart))
  const [rangeEnd, setRangeEnd] = useState(toDateInput(item?.rangeEnd))
  const [visibility, setVisibility] = useState<Visibility>(item?.visibility ?? 'private')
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

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      setError('标题必填')
      return
    }
    setBusy(true)
    setError('')
    try {
      await onSave({
        title: title.trim(),
        summary: summary.trim() || null,
        coverFrom: coverFrom.trim() || DEFAULT_COVER_FROM,
        coverTo: coverTo.trim() || DEFAULT_COVER_TO,
        rangeStart: rangeStart || null,
        rangeEnd: rangeEnd || null,
        visibility,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败')
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!onDelete) return
    if (!window.confirm('确定删除该时间轴？其下节点与进展将一并删除且不可恢复。')) return
    setBusy(true)
    setError('')
    try {
      await onDelete()
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败')
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
    >
      <div className="modal-header">
        <h2>{mode === 'create' ? '新建时间轴' : '编辑时间轴'}</h2>
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
          关闭
        </button>
      </div>
      <form id="timeline-editor-form" onSubmit={submit}>
        <div className="modal-grid">
          <div className="field">
            <label htmlFor="tl-title">标题（必填）</label>
            <input
              id="tl-title"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              disabled={busy}
            />
          </div>
          <div className="field">
            <label htmlFor="tl-summary">简介</label>
            <textarea
              id="tl-summary"
              className="input"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              disabled={busy}
            />
          </div>
          <div className="field-row-2">
            <div className="field">
              <label htmlFor="tl-cover-from">封面渐变起色</label>
              <input
                id="tl-cover-from"
                className="input"
                type="color"
                value={coverFrom}
                onChange={(e) => setCoverFrom(e.target.value)}
                disabled={busy}
              />
            </div>
            <div className="field">
              <label htmlFor="tl-cover-to">封面渐变止色</label>
              <input
                id="tl-cover-to"
                className="input"
                type="color"
                value={coverTo}
                onChange={(e) => setCoverTo(e.target.value)}
                disabled={busy}
              />
            </div>
          </div>
          <div
            className="timeline-card-cover"
            style={{ background: `linear-gradient(135deg, ${coverFrom}, ${coverTo})`, borderRadius: 8 }}
            aria-hidden="true"
          />
          <div className="field-row-2">
            <div className="field">
              <label htmlFor="tl-range-start">起止 · 开始</label>
              <input
                id="tl-range-start"
                className="input"
                type="date"
                value={rangeStart}
                onChange={(e) => setRangeStart(e.target.value)}
                disabled={busy}
              />
            </div>
            <div className="field">
              <label htmlFor="tl-range-end">起止 · 结束</label>
              <input
                id="tl-range-end"
                className="input"
                type="date"
                value={rangeEnd}
                onChange={(e) => setRangeEnd(e.target.value)}
                disabled={busy}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="tl-visibility">可见性</label>
            <select
              id="tl-visibility"
              className="select"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as Visibility)}
              disabled={busy}
            >
              {(Object.keys(VISIBILITY_LABELS) as Visibility[]).map((key) => (
                <option key={key} value={key}>
                  {VISIBILITY_LABELS[key]}
                </option>
              ))}
            </select>
            <p className="field-hint">本轮库页仅展示「我的」轴；陌生人请用分享链接只读访问。公开目录后续再做。</p>
          </div>
          {error ? <p className="form-error">{error}</p> : null}
        </div>
        <div className="modal-footer">
          {mode === 'edit' && onDelete ? (
            <button type="button" className="btn btn-danger" onClick={remove} disabled={busy}>
              删除
            </button>
          ) : (
            <span />
          )}
          <div className="btn-group">
            <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
              取消
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? '保存中…' : '保存'}
            </button>
          </div>
        </div>
      </form>
    </dialog>
  )
}
