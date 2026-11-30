import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import {
  createIngestSession,
  extractIngestSession,
  postIngestSessionMessage,
} from '../lib/api'
import type { IngestSession, IngestSessionMessage } from '../lib/types'

type Props = {
  timelineId: string
  onClose: () => void
  onExtracted?: () => Promise<void> | void
  onOpenCandidates?: () => void
}

export function SessionIngestDialog({ timelineId, onClose, onExtracted, onOpenCandidates }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [topic, setTopic] = useState('')
  const [session, setSession] = useState<IngestSession | null>(null)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [extractNotice, setExtractNotice] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [session?.messages.length])

  const startSession = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setExtractNotice('')
    try {
      const created = await createIngestSession(timelineId, topic.trim() || undefined)
      setSession(created)
      if (topic.trim()) {
        const primed = await postIngestSessionMessage(
          created.id,
          `主题：${topic.trim()}。请联网核实后整理成可抽取的时间轴节点草稿（日期｜标题｜摘要｜来源 URL）；不要罗列搜索结果列表；不确定处请标明。`,
        )
        setSession(primed)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '创建会话失败')
    } finally {
      setBusy(false)
    }
  }

  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (!session || !draft.trim()) return
    setBusy(true)
    setError('')
    setExtractNotice('')
    const content = draft.trim()
    setDraft('')
    try {
      const updated = await postIngestSessionMessage(session.id, content)
      setSession(updated)
    } catch (err) {
      setDraft(content)
      setError(err instanceof Error ? err.message : '发送失败')
    } finally {
      setBusy(false)
    }
  }

  const extract = async () => {
    if (!session) return
    setBusy(true)
    setError('')
    setExtractNotice('')
    try {
      const result = await extractIngestSession(session.id)
      setExtractNotice(`已生成 ${result.createdCount} 条候选`)
      await onExtracted?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : '生成候选失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog modal-dialog--wide session-ingest-dialog"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div className="modal-header">
        <h2>会话采集</h2>
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
          关闭
        </button>
      </div>

      {!session ? (
        <form className="modal-body session-ingest-start" onSubmit={startSession}>
          <p className="muted">
            围绕主题对话：助手会自行联网检索，并把结果整理成节点草稿；你纠偏补全后点「生成候选」。
          </p>
          <div className="field">
            <label htmlFor="session-ingest-topic">主题（可选）</label>
            <input
              id="session-ingest-topic"
              className="input"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="例如：DeepSeek 发展历程"
              disabled={busy}
            />
          </div>
          {error ? <p className="form-error">{error}</p> : null}
          <div className="modal-footer">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? '创建中…' : '开始会话'}
            </button>
          </div>
        </form>
      ) : (
        <div className="modal-body session-ingest-body">
          {session.topic ? <p className="session-ingest-topic">主题：{session.topic}</p> : null}
          <SessionChatLog messages={session.messages} listRef={listRef} />
          {error ? <p className="form-error">{error}</p> : null}
          {extractNotice ? <p className="form-success">{extractNotice}</p> : null}
          <form className="session-ingest-composer" onSubmit={send}>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={3}
              placeholder="提问、纠偏，或粘贴 URL…"
              disabled={busy}
            />
            <div className="session-ingest-actions">
              <button type="submit" className="btn btn-primary" disabled={busy || !draft.trim()}>
                {busy ? '处理中…' : '发送'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={extract} disabled={busy}>
                生成候选
              </button>
              {onOpenCandidates ? (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={onOpenCandidates}
                  disabled={busy}
                >
                  打开候选池
                </button>
              ) : null}
            </div>
          </form>
        </div>
      )}
    </dialog>
  )
}

/** Tool/search dumps stay in transcript for extract; UI only shows user ↔ assistant node drafts. */
function visibleMessages(messages: IngestSessionMessage[]) {
  return messages.filter((m) => {
    const role = m.role.toLowerCase()
    return role === 'user' || role === 'assistant'
  })
}

function SessionChatLog({
  messages,
  listRef,
}: {
  messages: IngestSessionMessage[]
  listRef: RefObject<HTMLDivElement | null>
}) {
  const chat = visibleMessages(messages)
  return (
    <div className="session-ingest-messages" ref={listRef}>
      {chat.length === 0 ? (
        <p className="muted">发送第一条消息开始调研。</p>
      ) : (
        chat.map((m) => <MessageBubble key={m.id} message={m} />)
      )}
    </div>
  )
}

function MessageBubble({ message }: { message: IngestSessionMessage }) {
  const kind = message.role.toLowerCase() === 'assistant' ? 'assistant' : 'user'
  const label = kind === 'assistant' ? '助手' : '我'
  return (
    <article className={`session-bubble session-bubble--${kind}`}>
      <header>{label}</header>
      <pre>{message.content}</pre>
    </article>
  )
}
