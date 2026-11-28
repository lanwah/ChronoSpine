export function formatInstant(value: string | null | undefined) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${day} ${hh}:${mm}`
}

export function toDatetimeLocalValue(value: string | null | undefined) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${day}T${hh}:${mm}`
}

export function fromDatetimeLocalValue(value: string) {
  const d = new Date(value)
  return d.toISOString()
}

/** Index after which the "now" marker should be inserted (-1 = before first). */
export function nowInsertAfterIndex(
  nodes: { occurredAt: string }[],
  sortAsc: boolean,
) {
  const now = Date.now()
  if (!nodes.length) return -1
  if (sortAsc) {
    let after = -1
    for (let i = 0; i < nodes.length; i += 1) {
      if (new Date(nodes[i].occurredAt).getTime() <= now) after = i
      else break
    }
    return after
  }
  let after = -1
  for (let i = 0; i < nodes.length; i += 1) {
    if (new Date(nodes[i].occurredAt).getTime() >= now) after = i
    else break
  }
  return after
}
