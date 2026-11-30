import { useEffect, useRef, useState, type FormEvent } from 'react'
import { analyzeIngest } from '../lib/api'

type Props = {
  timelineId: string
  onClose: () => void
  onDone?: () => Promise<void> | void
  onOpenCandidates?: () => void
}

export function AnalyzeIngestDialog({ timelineId, onClose, onDone, onOpenCandidates }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [sourceUrl, setSourceUrl] = useState('')
  const [topic, setTopic] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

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
    const url = sourceUrl.trim()
    const t = topic.trim()
    if (!url && !t) {
      setError('请填写来源地址或话题（至少一个）')
      return
    }
    if (url && !URL.canParse(url)) {
      setError('来源地址须为完整 URL（含 https://）')
      return
    }

    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await analyzeIngest(timelineId, {
        sourceUrl: url || undefined,
        topic: t || undefined,
      })
      setNotice(`已生成 ${result.createdCount} 条候选，请到候选池确认后入轴。`)
      await onDone?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : '智能采集失败')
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
        <h2>智能采集</h2>
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
          关闭
        </button>
      </div>
      <form className="modal-body" onSubmit={submit}>
        <p className="muted">
          提供分享对话链接、文章地址，或只填话题。系统会抓取材料，用 LLM 分析后拆成多条时间轴候选。
        </p>
        <div className="field">
          <label htmlFor="analyze-url">来源地址（可选）</label>
          <input
            id="analyze-url"
            className="input"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://chat.deepseek.com/share/..."
            disabled={busy}
          />
        </div>
        <div className="field">
          <label htmlFor="analyze-topic">话题（可选）</label>
          <input
            id="analyze-topic"
            className="input"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="例如：DeepSeek 发展历程"
            disabled={busy}
          />
        </div>
        {error ? <p className="form-error">{error}</p> : null}
        {notice ? <p className="form-success">{notice}</p> : null}
        <div className="modal-footer">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? '分析中…' : '提取并生成候选'}
          </button>
          {onOpenCandidates ? (
            <button type="button" className="btn btn-ghost" onClick={onOpenCandidates} disabled={busy}>
              打开候选池
            </button>
          ) : null}
        </div>
      </form>
    </dialog>
  )
}
