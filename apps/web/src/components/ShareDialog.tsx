import { useEffect, useRef, useState } from 'react'
import { createShareLink, deleteShareLink, getShareLink } from '../lib/api'
import type { ShareLinkInfo } from '../lib/types'

type Props = {
  timelineId: string
  onClose: () => void
}

export function ShareDialog({ timelineId, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [link, setLink] = useState<ShareLinkInfo | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [])

  useEffect(() => {
    getShareLink(timelineId)
      .then(setLink)
      .catch((e) => setError(e instanceof Error ? e.message : '加载分享失败'))
  }, [timelineId])

  const absoluteUrl = (path: string) => `${window.location.origin}${path}`

  const ensureLink = async () => {
    setBusy(true)
    setError('')
    setCopied(false)
    try {
      setLink(await createShareLink(timelineId))
    } catch (e) {
      setError(e instanceof Error ? e.message : '生成失败')
    } finally {
      setBusy(false)
    }
  }

  const copy = async () => {
    if (!link) return
    try {
      await navigator.clipboard.writeText(absoluteUrl(link.urlPath))
      setCopied(true)
    } catch {
      setError('复制失败，请手动选择链接')
    }
  }

  const revoke = async () => {
    if (!link || !confirm('吊销后原链接将失效，确定？')) return
    setBusy(true)
    setError('')
    try {
      await deleteShareLink(timelineId)
      setLink(null)
      setCopied(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : '吊销失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      onCancel={(e) => {
        // Prevent native close; parent unmounts via onClose (same pattern as TimelineEditor).
        // Do NOT wire onClose={onClose}: Strict Mode cleanup calls dialog.close(), which would
        // fire the close event and immediately set shareOpen=false before the user sees the dialog.
        e.preventDefault()
        onClose()
      }}
    >
      <div className="modal-header">
        <h2>只读分享</h2>
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          关闭
        </button>
      </div>
      <div className="modal-body">
        <div className="modal-grid">
          <p className="meta">生成链接后，他人可浏览时间轴，无法编辑。</p>
          {error ? <p className="form-error">{error}</p> : null}
          {link ? (
            <div className="field">
              <label htmlFor="share-url">分享链接</label>
              <textarea
                className="input share-url-input"
                id="share-url"
                readOnly
                rows={2}
                value={absoluteUrl(link.urlPath)}
                onFocus={(e) => e.currentTarget.select()}
              />
              <p className="field-hint">路径 {link.urlPath}</p>
            </div>
          ) : (
            <p className="meta">尚未生成分享链接。</p>
          )}
        </div>
        <div className="modal-footer">
          <div className="btn-group">
            {link ? (
              <>
                <button type="button" className="btn btn-ghost" onClick={() => void copy()} disabled={busy}>
                  {copied ? '已复制' : '复制链接'}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => void ensureLink()} disabled={busy}>
                  重新生成
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => void revoke()} disabled={busy}>
                  吊销
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => void ensureLink()} disabled={busy}>
                生成分享链接
              </button>
            )}
          </div>
        </div>
      </div>
    </dialog>
  )
}
