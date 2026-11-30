import { useEffect, useMemo, useRef, useState } from 'react'
import {
  confirmIngestCandidate,
  ingestNodeUrl,
  listIngestCandidates,
  rejectIngestCandidate,
  updateIngestCandidate,
} from '../lib/api'
import { fromDatetimeLocalValue, toDatetimeLocalValue } from '../lib/datetime'
import type { IngestCandidate } from '../lib/types'

type Props = {
  timelineId: string
  onClose: () => void
  onChanged?: () => Promise<void> | void
}

export function IngestDialog({ timelineId, onClose, onChanged }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [nodeUrl, setNodeUrl] = useState('')
  const [rows, setRows] = useState<IngestCandidate[]>([])
  const [busy, setBusy] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [draftTitle, setDraftTitle] = useState('')
  const [draftSummary, setDraftSummary] = useState('')
  const [draftDatetime, setDraftDatetime] = useState('')
  const [draftTags, setDraftTags] = useState('')
  const [draftEvidence, setDraftEvidence] = useState('')

  const selected = useMemo(() => rows.find((x) => x.id === editingId) ?? null, [rows, editingId])

  const reload = async () => {
    setRows(await listIngestCandidates(timelineId, 'candidate'))
  }

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [])

  useEffect(() => {
    reload().catch((e) => setError(e instanceof Error ? e.message : '加载候选失败'))
  }, [timelineId])

  const beginEdit = (row: IngestCandidate) => {
    setEditingId(row.id)
    setDraftTitle(row.proposedTitle ?? '')
    setDraftSummary(row.proposedSummary ?? '')
    setDraftDatetime(row.publishedAtNormalized ? toDatetimeLocalValue(row.publishedAtNormalized) : '')
    setDraftTags((row.proposedTags ?? []).join(', '))
    setDraftEvidence((row.evidenceSnippets ?? []).map((x) => x.snippet).join('\n'))
  }

  const createCandidate = async () => {
    if (!nodeUrl.trim()) {
      setError('请先输入节点 URL')
      return
    }
    setBusy(true)
    setError('')
    try {
      const created = await ingestNodeUrl(timelineId, nodeUrl.trim())
      setNodeUrl('')
      setRows((prev) => [created, ...prev.filter((x) => x.id !== created.id)])
      beginEdit(created)
    } catch (e) {
      setError(e instanceof Error ? e.message : '采集失败')
    } finally {
      setBusy(false)
    }
  }

  const saveEdit = async () => {
    if (!selected) return
    setBusy(true)
    setError('')
    try {
      const payload = {
        proposedTitle: draftTitle,
        proposedSummary: draftSummary,
        publishedAtRaw: draftDatetime || selected.publishedAtRaw || undefined,
        publishedAtNormalized: draftDatetime ? fromDatetimeLocalValue(draftDatetime) : null,
        proposedTags: draftTags
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
        evidenceSnippets: draftEvidence
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean),
      }
      const updated = await updateIngestCandidate(selected.id, payload)
      setRows((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
    } catch (e) {
      setError(e instanceof Error ? e.message : '更新失败')
    } finally {
      setBusy(false)
    }
  }

  const confirmRow = async (row: IngestCandidate) => {
    setBusy(true)
    setError('')
    try {
      await confirmIngestCandidate(row.id)
      await reload()
      if (onChanged) await onChanged()
      if (editingId === row.id) setEditingId(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : '确认失败')
    } finally {
      setBusy(false)
    }
  }

  const rejectRow = async (row: IngestCandidate) => {
    if (!confirm('确认拒绝该候选？')) return
    setBusy(true)
    setError('')
    try {
      await rejectIngestCandidate(row.id)
      await reload()
      if (editingId === row.id) setEditingId(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : '拒绝失败')
    } finally {
      setBusy(false)
    }
  }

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
        <h2>URL 采集候选</h2>
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
          关闭
        </button>
      </div>
      <div className="modal-body">
        <div className="modal-grid">
          <div className="field-row-2">
            <div className="field">
              <label htmlFor="ingest-url">节点 URL</label>
              <input
                id="ingest-url"
                className="input"
                placeholder="https://example.com/news/..."
                value={nodeUrl}
                onChange={(e) => setNodeUrl(e.target.value)}
                disabled={busy}
              />
            </div>
            <div className="field">
              <label>&nbsp;</label>
              <button type="button" className="btn btn-primary" onClick={() => void createCandidate()} disabled={busy}>
                {busy ? '处理中…' : '采集为候选'}
              </button>
            </div>
          </div>
          {error ? <p className="form-error">{error}</p> : null}

          <div className="ingest-candidate-list">
            {rows.length === 0 ? <p className="meta">暂无候选，请先输入 URL 采集。</p> : null}
            {rows.map((row) => (
              <article className="card ingest-candidate" key={row.id}>
                <div className="ingest-candidate__head">
                  <strong>{row.proposedTitle || '（待补标题）'}</strong>
                  <span className="chip chip--muted">置信度 {(row.confidence * 100).toFixed(0)}%</span>
                </div>
                <p className="meta">{row.sourceUrl}</p>
                <p className="meta">
                  时间：{row.publishedAtNormalized ? new Date(row.publishedAtNormalized).toLocaleString() : '未识别'}
                </p>
                <div className="ingest-candidate__actions">
                  <button type="button" className="btn btn-ghost" onClick={() => beginEdit(row)} disabled={busy}>
                    编辑
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => void rejectRow(row)} disabled={busy}>
                    拒绝
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => void confirmRow(row)} disabled={busy}>
                    确认入轴
                  </button>
                </div>
              </article>
            ))}
          </div>

          {selected ? (
            <section className="ingest-editor">
              <h3>编辑候选</h3>
              <div className="modal-grid">
                <div className="field">
                  <label>标题</label>
                  <input className="input" value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} disabled={busy} />
                </div>
                <div className="field">
                  <label>发生时间</label>
                  <input
                    className="input"
                    type="datetime-local"
                    value={draftDatetime}
                    onChange={(e) => setDraftDatetime(e.target.value)}
                    disabled={busy}
                  />
                </div>
                <div className="field">
                  <label>摘要</label>
                  <textarea className="input" rows={3} value={draftSummary} onChange={(e) => setDraftSummary(e.target.value)} disabled={busy} />
                </div>
                <div className="field">
                  <label>标签（逗号分隔）</label>
                  <input className="input" value={draftTags} onChange={(e) => setDraftTags(e.target.value)} disabled={busy} />
                </div>
                <div className="field">
                  <label>证据片段（每行一条）</label>
                  <textarea
                    className="input"
                    rows={4}
                    value={draftEvidence}
                    onChange={(e) => setDraftEvidence(e.target.value)}
                    disabled={busy}
                  />
                </div>
                <div className="modal-footer">
                  <span className="meta">确认前请确保标题、时间、证据片段完整。</span>
                  <button type="button" className="btn btn-primary" onClick={() => void saveEdit()} disabled={busy}>
                    保存候选编辑
                  </button>
                </div>
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </dialog>
  )
}
