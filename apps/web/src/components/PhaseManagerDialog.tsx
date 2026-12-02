import { useEffect, useRef, useState } from 'react'
import { deletePhase, listPhasesWithStats } from '../lib/api'
import type { PhaseWithStats } from '../lib/types'

type Props = {
  timelineId: string
  onClose: () => void
  onChanged: () => Promise<void>
}

export function PhaseManagerDialog({ timelineId, onClose, onChanged }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [rows, setRows] = useState<PhaseWithStats[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    setError('')
    try {
      setRows(await listPhasesWithStats(timelineId))
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载阶段失败')
    }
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
    void load()
  }, [timelineId])

  const remove = async (phase: PhaseWithStats) => {
    if (phase.nodeCount > 0) return
    if (!confirm(`删除阶段「${phase.name}」？`)) return
    setBusy(true)
    setError('')
    try {
      await deletePhase(timelineId, phase.id)
      await onChanged()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败')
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
        <h2>阶段管理</h2>
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
          关闭
        </button>
      </div>
      <div className="modal-grid">
        <p className="field-hint">
          仅可删除未被任何节点引用的阶段。在节点表单中输入新名称并保存即可自动新增阶段。
        </p>
        {rows.length === 0 ? (
          <p className="empty-state">当前时间轴尚无阶段，可在编辑节点时输入阶段名创建。</p>
        ) : (
          <ul className="phase-manager-list">
            {rows.map((p) => (
              <li key={p.id} className="phase-manager-row">
                <span className={`phase-header phase-header--${p.colorToken || 'teal'}`} style={{ display: 'inline-flex' }}>
                  <span>{p.name}</span>
                </span>
                <span className="field-hint" style={{ marginLeft: '0.75rem' }}>
                  {p.nodeCount > 0 ? `已关联 ${p.nodeCount} 个节点` : '未关联节点'}
                </span>
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ marginLeft: 'auto' }}
                  disabled={busy || p.nodeCount > 0}
                  title={p.nodeCount > 0 ? '仍有节点引用，无法删除' : '删除阶段'}
                  onClick={() => void remove(p)}
                >
                  删除
                </button>
              </li>
            ))}
          </ul>
        )}
        {error ? <p className="form-error">{error}</p> : null}
      </div>
      <div className="modal-footer">
        <div className="btn-group" style={{ marginLeft: 'auto' }}>
          <button type="button" className="btn btn-primary" onClick={onClose} disabled={busy}>
            完成
          </button>
        </div>
      </div>
    </dialog>
  )
}