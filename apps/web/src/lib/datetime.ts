/** Format for display: prefer wall-clock components when value has no offset. */
export function formatInstant(value: string | null | undefined) {
  if (!value) return '—'
  const wall = parseWallClock(value)
  if (wall) return `${wall.date} ${wall.time}`
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return formatLocalParts(d)
}

/** datetime-local value from stored instant / naive local string. */
export function toDatetimeLocalValue(value: string | null | undefined) {
  if (!value) return ''
  const wall = parseWallClock(value)
  if (wall) return `${wall.date}T${wall.time}`
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const parts = formatLocalParts(d)
  return parts.replace(' ', 'T')
}

/**
 * datetime-local → API payload.
 * Keep naive wall clock (no toISOString) so edit/save does not shift by timezone.
 */
export function fromDatetimeLocalValue(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return trimmed
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) return `${trimmed}:00`
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(trimmed)) return trimmed.slice(0, 19)
  const d = new Date(trimmed)
  if (Number.isNaN(d.getTime())) return trimmed
  const local = toDatetimeLocalValue(d.toISOString())
  return local ? `${local}:00` : trimmed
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

function formatLocalParts(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${day} ${hh}:${mm}`
}

/** Naive `YYYY-MM-DD[T ]HH:mm[:ss]` with no Z / offset → wall clock parts. */
function parseWallClock(value: string): { date: string; time: string } | null {
  const m = value
    .trim()
    .match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?\s*$/)
  if (!m) return null
  return { date: m[1], time: m[2] }
}
