import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createPhase } from '../lib/api'
import { fromDatetimeLocalValue, toDatetimeLocalValue } from '../lib/datetime'
import { phaseNameForId, resolvePhaseIdFromText } from '../lib/phaseResolve'
import { formatTagInput, parseTagInput } from '../lib/tags'
import type { EventNode, NodeInput, Phase, SourceRef } from '../lib/types'
import { PhaseManagerDialog } from './PhaseManagerDialog'
import { TagPickerDialog } from './TagPickerDialog'

type DraftTopic = SourceRef
type DraftProgress = {
  id?: string
  occurredAt: string
  title: string
  summary: string
  eventSourceLabel: string
  eventSourceUrl: string
  sameTopicEvents: DraftTopic[]
}

type Props = {
  mode: 'create' | 'edit'
  node?: EventNode | null
  timelineId: string
  phases: Phase[]
  onPhasesChanged?: () => Promise<void>
  onCancel: () => void
  onSave: (input: NodeInput, progressDrafts: DraftProgress[]) => Promise<void>
  onDelete?: () => Promise<void>
}

function emptyTopic(): DraftTopic {
  return { label: '', publisher: '', url: '' }
}

function emptyProgress(): DraftProgress {
  return {
    occurredAt: toDatetimeLocalValue(new Date().toISOString()),
    title: '',
    summary: '',
    eventSourceLabel: '',
    eventSourceUrl: '',
    sameTopicEvents: [],
  }
}

export function NodeEditor({
  mode,
  node,
  timelineId,
  phases,
  onPhasesChanged,
  onCancel,
  onSave,
  onDelete,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [occurredAt, setOccurredAt] = useState(toDatetimeLocalValue(node?.occurredAt ?? new Date().toISOString()))
  const [title, setTitle] = useState(node?.title ?? '')
  const [summary, setSummary] = useState(node?.summary ?? '')
  const [description, setDescription] = useState(node?.description ?? '')
  const [importance, setImportance] = useState(node?.importance ?? 'normal')
  const [phaseText, setPhaseText] = useState(phaseNameForId(phases, node?.phaseId))
  const [phaseManagerOpen, setPhaseManagerOpen] = useState(false)
  const [tagPickerOpen, setTagPickerOpen] = useState(false)
  const [tags, setTags] = useState(formatTagInput(node?.tags ?? []))
  const [sourceLabel, setSourceLabel] = useState(node?.eventSource?.label ?? '')
  const [sourceUrl, setSourceUrl] = useState(node?.eventSource?.url ?? '')
  const [sourcePublisher, setSourcePublisher] = useState(node?.eventSource?.publisher ?? '')
  const [topics, setTopics] = useState<DraftTopic[]>(
    (node?.sameTopicEvents ?? []).map((t) => ({
      label: t.label,
      publisher: t.publisher ?? '',
      url: t.url ?? '',
      occurredAt: t.occurredAt ?? '',
    })),
  )
  const [progressList, setProgressList] = useState<DraftProgress[]>(
    (node?.progress ?? []).map((p) => ({
      id: p.id,
      occurredAt: toDatetimeLocalValue(p.occurredAt),
      title: p.title,
      summary: p.summary ?? '',
      eventSourceLabel: p.eventSource?.label ?? '',
      eventSourceUrl: p.eventSource?.url ?? '',
      sameTopicEvents: (p.sameTopicEvents ?? []).map((t) => ({
        label: t.label,
        publisher: t.publisher ?? '',
        url: t.url ?? '',
      })),
    })),
  )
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
    setBusy(true)
    setError('')
    try {
      let resolvedPhaseId: string | null
      const phaseResolution = resolvePhaseIdFromText(phases, phaseText)
      if (phaseResolution === 'create') {
        const created = await createPhase(timelineId, { name: phaseText.trim() })
        resolvedPhaseId = created.id
        await onPhasesChanged?.()
      } else {
        resolvedPhaseId = phaseResolution
      }

      const eventSource =
        sourceLabel.trim() || sourceUrl.trim() || sourcePublisher.trim()
          ? {
              label: sourceLabel.trim() || sourcePublisher.trim() || sourceUrl.trim(),
              publisher: sourcePublisher.trim() || null,
              url: sourceUrl.trim() || null,
              occurredAt: null,
            }
          : null
      const input: NodeInput = {
        phaseId: resolvedPhaseId,
        occurredAt: fromDatetimeLocalValue(occurredAt),
        sameDayOrder: node?.sameDayOrder ?? 0,
        title: title.trim(),
        summary: summary.trim() || null,
        description: description.trim() || null,
        importance,
        tags: parseTagInput(tags),
        eventSource,
        sameTopicEvents: topics
          .map((t) => ({
            label: t.label.trim(),
            publisher: (t.publisher ?? '').trim() || null,
            url: (t.url ?? '').trim() || null,
            occurredAt: (t.occurredAt ?? '').trim() || null,
          }))
          .filter((t) => t.label || t.publisher || t.url),
      }
      await onSave(input, progressList)
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败')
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
        onCancel()
      }}
    >
      <div className="modal-header">
        <h2>{mode === 'create' ? '添加事件节点' : '编辑事件节点'}</h2>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          关闭
        </button>
      </div>
      <form id="node-editor-form" onSubmit={submit}>
        <div className="modal-grid">
          <div className="field-row-2">
            <div className="field">
              <label htmlFor="ne-occurred-at">发生时间（必填）</label>
              <input
                className="input"
                id="ne-occurred-at"
                type="datetime-local"
                required
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="ne-importance">重要性</label>
              <select
                className="select"
                id="ne-importance"
                value={importance}
                onChange={(e) => setImportance(e.target.value)}
              >
                <option value="low">低</option>
                <option value="normal">普通</option>
                <option value="high">高</option>
                <option value="milestone">里程碑</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="ne-title">标题（必填）</label>
            <input
              className="input"
              id="ne-title"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="ne-summary">摘要</label>
            <input
              className="input"
              id="ne-summary"
              maxLength={200}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="ne-desc">描述</label>
            <textarea
              className="input"
              id="ne-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="field-row-2">
            <div className="field phase-field">
              <label htmlFor="ne-phase">阶段</label>
              <div className="phase-field__control">
                <input
                  className="input phase-field__input"
                  id="ne-phase"
                  list="ne-phase-datalist"
                  placeholder="选择或输入；留空未分组"
                  value={phaseText}
                  onChange={(e) => setPhaseText(e.target.value)}
                  disabled={busy}
                />
                <button
                  type="button"
                  className="phase-field__manage-tag"
                  onClick={() => setPhaseManagerOpen(true)}
                  disabled={busy}
                >
                  阶段管理
                </button>
              </div>
              <datalist id="ne-phase-datalist">
                {phases.map((p) => (
                  <option key={p.id} value={p.name} />
                ))}
              </datalist>
            </div>
            <div className="field phase-field">
              <label htmlFor="ne-tags">标签</label>
              <div className="phase-field__control">
                <input
                  className="input phase-field__input"
                  id="ne-tags"
                  placeholder="逗号分隔；或点选已有标签"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  disabled={busy}
                />
                <button
                  type="button"
                  className="phase-field__manage-tag"
                  onClick={() => setTagPickerOpen(true)}
                  disabled={busy}
                >
                  选择标签
                </button>
              </div>
            </div>
          </div>
          <div className="field-row-2">
            <div className="field">
              <label htmlFor="ne-source-label">事件源名称</label>
              <input
                className="input"
                id="ne-source-label"
                value={sourceLabel}
                onChange={(e) => setSourceLabel(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="ne-source-url">事件源链接</label>
              <input
                className="input"
                id="ne-source-url"
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="ne-source-publisher">事件源渠道</label>
            <input
              className="input"
              id="ne-source-publisher"
              value={sourcePublisher}
              onChange={(e) => setSourcePublisher(e.target.value)}
            />
          </div>
          <fieldset className="editor-fieldset">
            <legend>同题事件</legend>
            {topics.map((t, i) => (
              <div className="field-row-2" key={i}>
                <input
                  className="input"
                  placeholder="标题"
                  value={t.label}
                  onChange={(e) =>
                    setTopics((list) => list.map((x, idx) => (idx === i ? { ...x, label: e.target.value } : x)))
                  }
                />
                <input
                  className="input"
                  placeholder="渠道"
                  value={t.publisher ?? ''}
                  onChange={(e) =>
                    setTopics((list) =>
                      list.map((x, idx) => (idx === i ? { ...x, publisher: e.target.value } : x)),
                    )
                  }
                />
              </div>
            ))}
            <button type="button" className="btn btn-ghost" onClick={() => setTopics((list) => [...list, emptyTopic()])}>
              + 添加同题报道
            </button>
          </fieldset>
          <fieldset className="editor-fieldset">
            <legend>事件进展</legend>
            {progressList.map((p, i) => (
              <div key={p.id ?? i} className="field" style={{ marginBottom: '0.75rem' }}>
                <input
                  className="input"
                  type="datetime-local"
                  value={p.occurredAt}
                  onChange={(e) =>
                    setProgressList((list) =>
                      list.map((x, idx) => (idx === i ? { ...x, occurredAt: e.target.value } : x)),
                    )
                  }
                />
                <input
                  className="input"
                  placeholder="进展标题"
                  value={p.title}
                  onChange={(e) =>
                    setProgressList((list) =>
                      list.map((x, idx) => (idx === i ? { ...x, title: e.target.value } : x)),
                    )
                  }
                />
                <input
                  className="input"
                  placeholder="进展摘要"
                  value={p.summary}
                  onChange={(e) =>
                    setProgressList((list) =>
                      list.map((x, idx) => (idx === i ? { ...x, summary: e.target.value } : x)),
                    )
                  }
                />
              </div>
            ))}
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setProgressList((list) => [...list, emptyProgress()])}
            >
              + 添加进展
            </button>
          </fieldset>
          {error ? <p className="field-hint" style={{ color: '#fca5a5' }}>{error}</p> : null}
        </div>
        <div className="modal-footer">
          {mode === 'edit' && onDelete ? (
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={async () => {
                if (!confirm('确定删除该节点？')) return
                setBusy(true)
                try {
                  await onDelete()
                } finally {
                  setBusy(false)
                }
              }}
            >
              删除节点
            </button>
          ) : null}
          <div className="btn-group" style={{ marginLeft: 'auto' }}>
            <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
              取消
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              保存
            </button>
          </div>
        </div>
      </form>
      {phaseManagerOpen ? (
        <PhaseManagerDialog
          timelineId={timelineId}
          onClose={() => setPhaseManagerOpen(false)}
          onChanged={async () => {
            await onPhasesChanged?.()
          }}
        />
      ) : null}
      {tagPickerOpen ? (
        <TagPickerDialog
          timelineId={timelineId}
          selectedRaw={tags}
          onClose={() => setTagPickerOpen(false)}
          onApply={(next) => {
            setTags(next)
            setTagPickerOpen(false)
          }}
        />
      ) : null}
    </dialog>
  )
}

export type { DraftProgress }
