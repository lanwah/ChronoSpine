/** Split comma/顿号-separated tag input into trimmed unique values (first casing wins). */
export function parseTagInput(raw: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const part of raw.split(/[,，、]/)) {
    const tag = part.trim()
    if (!tag) continue
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(tag)
  }
  return out
}

/** Join tags for the comma-separated editor field. */
export function formatTagInput(tags: string[]): string {
  return parseTagInput(tags.join(', ')).join(', ')
}

/** Unique tags across nodes, sorted for zh locale. */
export function collectUniqueTags(nodes: { tags?: string[] | null }[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const node of nodes) {
    for (const raw of node.tags ?? []) {
      const tag = raw.trim()
      if (!tag) continue
      const key = tag.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      out.push(tag)
    }
  }
  return out.sort((a, b) => a.localeCompare(b, 'zh'))
}
