import { useEffect, useMemo, useRef, useState } from 'react'
import { listIngestJobs, retryIngestJob, startBootstrapIngest } from '../lib/api'
import type { IngestJob } from '../lib/types'

type Props = {
  timelineId: string
  onClose: () => void
  onChanged?: () => Promise<void> | void
}

const STATUS_LABEL: Record<string, string> = {
  queued: '排队中',
  running: '执行中',
  completed: '已完成',
  failed: '失败',
}

function statusChipClass(status: string): string {
  switch (status) {
    case 'queued':
      return 'chip chip--muted'
    case 'running':
      return 'chip chip--amber'
    case 'completed':
      return 'chip'
    case 'failed':
      return 'chip chip--danger'
    default:
      return 'chip chip--muted'
  }
}

function isActiveStatus(status: string) {
  return status === 'queued' || status === 'running'
}

export function BootstrapDialog({ timelineId, onClose, onChanged }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [siteUrl, setSiteUrl] = useState('')
  const [maxPages, setMaxPages] = useState('20')
  const [jobs, setJobs] = useState<IngestJob[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const hasActive = useMemo(() => jobs.some((j) => isActiveStatus(j.status)), [jobs])

  const reload = async () => {
    const rows = await listIngestJobs(timelineId)
    setJobs(rows)
    return rows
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
    reload().catch((e) => setError(e instanceof Error ? e.message : '加载任务失败'))
  }, [timelineId])

  useEffect(() => {
    if (!hasActive) return
    const timer = window.setInterval(() => {
      reload()
        .then(async (rows) => {
          const stillActive = rows.some((j) => isActiveStatus(j.status))
          if (!stillActive && onChanged) await onChanged()
        })
        .catch(() => {
          /* keep last list; next tick retries */
        })
    }, 2500)
    return () => window.clearInterval(timer)
  }, [hasActive, timelineId, onChanged])

  const startJob = async () => {
    const url = siteUrl.trim()
    if (!url) {
      setError('请先输入官网 URL')
      return
    }
    const pages = Number(maxPages)
    if (!Number.isFinite(pages) || pages <= 0) {
      setError('最大页数须为正整数')
      return
    }
    setBusy(true)
    setError('')
    try {
      await startBootstrapIngest(timelineId, url, Math.min(Math.floor(pages), 1000))
      setSiteUrl('')
      await reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : '启动任务失败')
    } finally {
      setBusy(false)
    }
  }

  const retryJob = async (job: IngestJob) => {
    const tip =
      job.status === 'running'
        ? '将中断当前执行并把任务重新排队，确认？'
        : '确认重试该失败任务？'
    if (!confirm(tip)) return
    setBusy(true)
    setError('')
    try {
      await retryIngestJob(job.id)
      await reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : '重试失败')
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
        <h2>官网 Bootstrap 任务</h2>
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
          关闭
        </button>
      </div>
      <div className="modal-body">
        <div className="modal-grid">
          <div className="field-row-2">
            <div className="field">
              <label htmlFor="bootstrap-url">官网 URL</label>
              <input
                id="bootstrap-url"
                className="input"
                placeholder="https://example.com/"
                value={siteUrl}
                onChange={(e) => setSiteUrl(e.target.value)}
                disabled={busy}
              />
            </div>
            <div className="field">
              <label htmlFor="bootstrap-max-pages">最大页数</label>
              <input
                id="bootstrap-max-pages"
                className="input"
                type="number"
                min={1}
                max={1000}
                value={maxPages}
                onChange={(e) => setMaxPages(e.target.value)}
                disabled={busy}
              />
            </div>
          </div>
          <div className="modal-footer">
            <span className="meta">任务异步执行；完成后可到「URL采集」确认候选入轴。</span>
            <button type="button" className="btn btn-primary" onClick={() => void startJob()} disabled={busy}>
              {busy ? '处理中…' : '启动 Bootstrap'}
            </button>
          </div>
          {error ? <p className="form-error">{error}</p> : null}

          <div className="bootstrap-job-list">
            {jobs.length === 0 ? <p className="meta">暂无任务。输入官网地址后启动。</p> : null}
            {jobs.map((job) => {
              const metrics = job.metrics
              const failures = metrics?.failures ?? []
              const discovered = metrics?.discovered ?? null
              const expanded = expandedId === job.id
              return (
                <article className={`card bootstrap-job bootstrap-job--${job.status}`} key={job.id}>
                  <div className="bootstrap-job__head">
                    <strong className="bootstrap-job__url">{job.officialSiteUrl}</strong>
                    <span className={statusChipClass(job.status)}>
                      {STATUS_LABEL[job.status] ?? job.status}
                    </span>
                  </div>
                  <p className="meta">
                    上限 {job.maxPages} 页 · 候选累计 {job.candidateCount}
                    {discovered != null ? ` · 已发现 ${discovered} URL` : ''}
                    {metrics
                      ? ` · 已处理 ${metrics.processed}/${discovered ?? '?'} · 成功 ${metrics.created} / 跳过 ${metrics.skipped} / 失败 ${metrics.failed}`
                      : ''}
                  </p>
                  <p className="meta">更新于 {new Date(job.updatedAt).toLocaleString()}</p>
                  {job.status === 'running' && (discovered == null || discovered === 0) && (metrics?.processed ?? 0) === 0 ? (
                    <p className="bootstrap-job__hint" role="status">
                      正在发现页面 / 调用模型抽取，指标会逐步刷新；可点「重新排队」中断后重跑。
                    </p>
                  ) : null}
                  {job.errorMessage ? <p className="form-error">任务错误：{job.errorMessage}</p> : null}
                  {failures.length > 0 ? (
                    <div className="bootstrap-job__failures">
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => setExpandedId(expanded ? null : job.id)}
                      >
                        {expanded ? '收起失败明细' : `查看失败明细（${failures.length}）`}
                      </button>
                      {expanded ? (
                        <ul className="bootstrap-job__failure-list">
                          {failures.map((f) => (
                            <li key={`${f.url}|${f.error}`}>
                              <a href={f.url} target="_blank" rel="noreferrer">
                                {f.url}
                              </a>
                              <span className="meta">{f.error}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ) : null}
                  <div className="bootstrap-job__actions">
                    {job.status === 'failed' || job.status === 'running' ? (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => void retryJob(job)}
                        disabled={busy}
                        title={job.status === 'running' ? '若长时间停在执行中，可重新排队' : undefined}
                      >
                        {job.status === 'running' ? '重新排队' : '重试'}
                      </button>
                    ) : null}
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </div>
    </dialog>
  )
}
