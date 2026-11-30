import type { BootstrapFailure, BootstrapJobMetrics } from './types'

export function normalizeBootstrapMetrics(raw: unknown): BootstrapJobMetrics | null {
  if (raw == null || typeof raw !== 'object') return null
  const m = raw as Record<string, unknown>
  const failuresRaw = (m.failures ?? m.Failures) as unknown
  const failures: BootstrapFailure[] = Array.isArray(failuresRaw)
    ? failuresRaw
        .map((item) => {
          if (item == null || typeof item !== 'object') return null
          const f = item as Record<string, unknown>
          const url = String(f.url ?? f.Url ?? '')
          const error = String(f.error ?? f.Error ?? '')
          if (!url && !error) return null
          return { url, error }
        })
        .filter((x): x is BootstrapFailure => x != null)
    : []

  return {
    discovered: Number(m.discovered ?? m.Discovered ?? 0),
    processed: Number(m.processed ?? m.Processed ?? 0),
    created: Number(m.created ?? m.Created ?? 0),
    skipped: Number(m.skipped ?? m.Skipped ?? 0),
    failed: Number(m.failed ?? m.Failed ?? 0),
    failures,
  }
}
