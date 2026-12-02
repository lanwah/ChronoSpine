import { useEffect, useMemo, useRef, useState } from 'react'
import {
  confirmIngestCandidate,
  ingestNodeUrl,
  listIngestCandidates,
  rejectIngestCandidate,
  updateIngestCandidate,
} from '../lib/api'
import { fromDatetimeLocalValue, toDatetimeLocalValue } from '../lib/datetime'
import {
  assessCandidateQuality,
  assessIngestCandidate,
  type CandidateQuality,
  type ConfidenceBand,
} from '../lib/ingestCandidateQuality'
import { sortIngestCandidatesByEventTime } from '../lib/ingestCandidateSort'
import type { DedupeMatch, IngestCandidate } from '../lib/types'

function isHttpSourceUrl(url: string): boolean {
  return /^https?:\/\//i.test(url)
}

function formatDedupeHint(matches: DedupeMatch[] | undefined): string | null {
  if (!matches || matches.length === 0) return null
  const exactNode = matches.find((m) => m.kind === 'exact' && m.targetType === 'node')
  if (exactNode) {
    return `与已有节点「${exactNode.title || exactNode.targetId}」指纹重复：确认后将合并为同题来源，不新建节点。`
  }
  const exactCandidate = matches.find((m) => m.kind === 'exact' && m.targetType === 'candidate')
  if (exactCandidate) {
    return `与其他候选「${exactCandidate.title || exactCandidate.targetId}」指纹重复，请核对是否重复采集。`
  }
  const sameTopic = matches.filter((m) => m.kind === 'same_topic')
  if (sameTopic.length === 0) return null
  const titles = sameTopic
    .slice(0, 2)
    .map((m) => m.title || m.targetId)
    .join('、')
  return `疑似同题（${sameTopic.length}）：${titles}${sameTopic.length > 2 ? '…' : ''}。确认后将写入同题引用。`
}

type Props = {
  timelineId: string
  onClose: () => void
  onChanged?: () => Promise<void> | void
}

function confidenceChipClass(band: ConfidenceBand): string {
  switch (band) {
    case 'high':
      return 'chip'
    case 'review':
      return 'chip chip--amber'
    case 'low':
      return 'chip chip--danger'
  }
}

function candidateClassName(quality: CandidateQuality): string {
  const parts = ['card', 'ingest-candidate']
  if (quality.confidenceBand === 'low') parts.push('ingest-candidate--low-confidence')
  else if (quality.confidenceBand === 'review' || quality.blockers.length > 0) {
    parts.push('ingest-candidate--needs-review')
  }
  if (quality.blockers.length > 0) parts.push('ingest-candidate--blocked')
  return parts.join(' ')
}

export function IngestDialog({ timelineId, onClose, onChanged }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const editorRef = useRef<HTMLElement>(null)
  const titleInputRef = useRef<HTMLInputElement>(null)
  const [nodeUrl, setNodeUrl] = useState('')
  const [rows, setRows] = useState<IngestCandidate[]>([])
  const [busy, setBusy] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [saveNotice, setSaveNotice] = useState('')
  const [draftTitle, setDraftTitle] = useState('')
  const [draftSummary, setDraftSummary] = useState('')
  const [draftDatetime, setDraftDatetime] = useState('')
  const [draftTags, setDraftTags] = useState('')
  const [draftEvidence, setDraftEvidence] = useState('')

  const selected = useMemo(() => rows.find((x) => x.id === editingId) ?? null, [rows, editingId])

  const draftQuality = useMemo(() => {
    if (!selected) return null
    return assessCandidateQuality({
      proposedTitle: draftTitle,
      publishedAtNormalized: draftDatetime ? fromDatetimeLocalValue(draftDatetime) : null,
      evidenceSnippets: draftEvidence
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean),
      confidence: selected.confidence,
    })
  }, [selected, draftTitle, draftDatetime, draftEvidence])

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

  useEffect(() => {
    if (!editingId) return
    const frame = requestAnimationFrame(() => {
      editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      titleInputRef.current?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [editingId])

  useEffect(() => {
    setSaveNotice('')
  }, [draftTitle, draftSummary, draftDatetime, draftTags, draftEvidence])

  const beginEdit = (row: IngestCandidate) => {
    setEditingId(row.id)
    setError('')
    setSaveNotice('')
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
    setSaveNotice('')
    try {
      const created = await ingestNodeUrl(timelineId, nodeUrl.trim())
      setNodeUrl('')
      setRows((prev) => sortIngestCandidatesByEventTime([created, ...prev.filter((x) => x.id !== created.id)]))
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
    setSaveNotice('')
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
      setRows((prev) =>
        sortIngestCandidatesByEventTime(prev.map((x) => (x.id === updated.id ? updated : x))),
      )
      setSaveNotice('已保存，可继续确认入轴。')
    } catch (e) {
      setError(e instanceof Error ? e.message : '更新失败')
    } finally {
      setBusy(false)
    }
  }

  const renderEditor = () => {
    if (!selected || !draftQuality) return null
    const statusText = error
      ? error
      : saveNotice
        ? saveNotice
        : draftQuality.canConfirm
          ? '关键字段已齐，保存后即可确认入轴。'
          : `保存前仍缺：${draftQuality.blockerLabels.join('、')}`
    const statusClass = error || (!saveNotice && !draftQuality.canConfirm) ? 'form-error' : 'meta'
    return (
      <section ref={editorRef} className="ingest-editor" aria-label="编辑候选">
        <h3>编辑候选</h3>
        <div className="modal-grid">
          <div className="field">
            <label>标题</label>
            <input
              ref={titleInputRef}
              className="input"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              disabled={busy}
            />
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
            <span className={statusClass} role="status">
              {statusText}
            </span>
            <button type="button" className="btn btn-primary" onClick={() => void saveEdit()} disabled={busy}>
              {busy ? '保存中…' : saveNotice ? '已保存' : '保存候选编辑'}
            </button>
          </div>
        </div>
      </section>
    )
  }

  const confirmRow = async (row: IngestCandidate) => {
    const quality = assessIngestCandidate(row)
    if (!quality.canConfirm) {
      setError(`无法确认：${quality.blockerLabels.join('、')}。请先编辑并保存。`)
      beginEdit(row)
      return
    }
    const dedupeHint = formatDedupeHint(row.dedupeMatches)
    if (dedupeHint && !confirm(`${dedupeHint}\n\n仍要继续确认？`)) return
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
        <h2>候选池{rows.length > 0 ? `（${rows.length}）` : ''}</h2>
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
          关闭
        </button>
      </div>
      <div className="modal-body">
        <div className="modal-grid">
          <p className="muted">
            审核智能采集 / 会话 / Agent / URL 生成的草稿；确认后入正式时间轴。也可在下方用单个 URL 追加一条候选。
          </p>
          <div className="field-row-2">
            <div className="field">
              <label htmlFor="ingest-url">节点 URL（可选）</label>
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
            {rows.length === 0 ? <p className="meta">暂无待审候选。可用顶栏「采集」生成，或在上方输入 URL。</p> : null}
            {rows.map((row) => {
              const quality = assessIngestCandidate(row)
              const dedupeHint = formatDedupeHint(row.dedupeMatches)
              const exactNode = row.dedupeMatches?.some((m) => m.kind === 'exact' && m.targetType === 'node')
              const isEditing = editingId === row.id
              return (
                <div key={row.id} className="ingest-candidate-group">
                  <article
                    className={`${candidateClassName(quality)}${isEditing ? ' ingest-candidate--editing' : ''}`}
                  >
                    <div className="ingest-candidate__head">
                      <strong>{row.proposedTitle || '（待补标题）'}</strong>
                      <span className={confidenceChipClass(quality.confidenceBand)}>
                        {(row.confidence * 100).toFixed(0)}% · {quality.confidenceLabel}
                      </span>
                    </div>
                    <p className="meta ingest-candidate__source">
                      {row.sourceType === 'agent' ? (
                        <span className="ingest-source-badge" title="外部 Agent 提交">
                          Agent
                        </span>
                      ) : null}
                      {row.sourceType === 'session' ? (
                        <span className="ingest-source-badge ingest-source-badge--session">会话</span>
                      ) : null}
                      {isHttpSourceUrl(row.sourceUrl) ? (
                        <a href={row.sourceUrl} target="_blank" rel="noreferrer">
                          {row.sourceUrl}
                        </a>
                      ) : (
                        <span>{row.sourceUrl}</span>
                      )}
                    </p>
                    <p className="meta">
                      时间：{row.publishedAtNormalized ? new Date(row.publishedAtNormalized).toLocaleString() : '未识别'}
                    </p>
                    {!quality.canConfirm ? (
                      <p className="ingest-candidate__blockers" role="status">
                        无法确认：{quality.blockerLabels.join('、')}
                      </p>
                    ) : quality.confidenceBand === 'low' ? (
                      <p className="ingest-candidate__hint" role="status">
                        置信度偏低，建议核对后再确认或直接拒绝。
                      </p>
                    ) : quality.confidenceBand === 'review' ? (
                      <p className="ingest-candidate__hint" role="status">
                        建议人工复核标题、时间与证据后再确认。
                      </p>
                    ) : null}
                    {dedupeHint ? (
                      <p className="ingest-candidate__dedupe" role="status">
                        {dedupeHint}
                      </p>
                    ) : null}
                    <div className="ingest-candidate__actions">
                      <button type="button" className="btn btn-ghost" onClick={() => beginEdit(row)} disabled={busy}>
                        {isEditing ? '编辑中' : '编辑'}
                      </button>
                      <button type="button" className="btn btn-ghost" onClick={() => void rejectRow(row)} disabled={busy}>
                        拒绝
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => void confirmRow(row)}
                        disabled={busy || !quality.canConfirm}
                        title={quality.canConfirm ? undefined : `无法确认：${quality.blockerLabels.join('、')}`}
                      >
                        {exactNode ? '合并同题' : '确认入轴'}
                      </button>
                    </div>
                  </article>
                  {isEditing ? renderEditor() : null}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </dialog>
  )
}
