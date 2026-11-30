export type ChronoSpineConfig = {
  baseUrl: string
  token: string
}

export function loadConfig(): ChronoSpineConfig {
  const baseUrl = (process.env.CHRONOSPINE_API_BASE ?? 'http://localhost:5154').replace(/\/+$/, '')
  const token = process.env.CHRONOSPINE_TOKEN?.trim() ?? ''
  if (!token) {
    throw new Error('CHRONOSPINE_TOKEN is required (JWT from POST /api/auth/login).')
  }
  return { baseUrl, token }
}

export async function apiJson<T>(
  config: ChronoSpineConfig,
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(`${config.baseUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${config.token}`,
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let parsed: unknown = null
  if (text) {
    try {
      parsed = JSON.parse(text) as unknown
    } catch {
      parsed = { raw: text }
    }
  }
  if (!res.ok) {
    const err =
      parsed && typeof parsed === 'object' && parsed !== null && 'error' in parsed
        ? String((parsed as { error: unknown }).error)
        : text || res.statusText
    throw new Error(`ChronoSpine API ${res.status}: ${err}`)
  }
  return parsed as T
}
