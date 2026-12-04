#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { apiJson, loadConfig } from './api.js'

const evidenceSchema = z.object({
  snippet: z.string().min(1).describe('Evidence quote or claim text'),
  locator: z.string().nullable().optional().describe('e.g. para:2 or agent:claim'),
  url: z.string().nullable().optional().describe('https URL when available'),
})

const eventSchema = z.object({
  title: z.string().min(1),
  summary: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  publishedAtRaw: z.string().nullable().optional(),
  publishedAtNormalized: z
    .string()
    .nullable()
    .optional()
    .describe('ISO-8601 UTC when known; confirm still requires a date'),
  confidence: z.number().min(0).max(1).optional(),
  tags: z.array(z.string()).optional(),
  sourceUrl: z
    .string()
    .nullable()
    .optional()
    .describe('https URL or omit for agent:// pseudo URI'),
  evidenceSnippets: z.array(evidenceSchema).min(1),
})

function textResult(data: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
  }
}

function errorResult(err: unknown) {
  const message = err instanceof Error ? err.message : String(err)
  return {
    isError: true as const,
    content: [{ type: 'text' as const, text: message }],
  }
}

const server = new McpServer({
  name: 'chronospine',
  version: '0.1.3',
})

server.registerTool(
  'list_timelines',
  {
    description:
      'List ChronoSpine timelines owned by the authenticated user. Use to pick timelineId before submit_candidates.',
  },
  async () => {
    try {
      const config = loadConfig()
      const rows = await apiJson<unknown[]>(config, 'GET', '/api/timelines')
      return textResult(rows)
    } catch (err) {
      return errorResult(err)
    }
  },
)

server.registerTool(
  'list_phases',
  {
    description:
      'List phases for a timeline (id, name, sortOrder, colorToken, nodeCount). Call after list_timelines to map events to an existing phase id when drafting nodes; use exact name match if creating via the Web combobox later.',
    inputSchema: {
      timelineId: z.string().min(1).describe('Target timeline id from list_timelines'),
    },
  },
  async ({ timelineId }) => {
    try {
      const config = loadConfig()
      const rows = await apiJson<unknown[]>(
        config,
        'GET',
        `/api/timelines/${encodeURIComponent(timelineId)}/phases`,
      )
      return textResult(rows)
    } catch (err) {
      return errorResult(err)
    }
  },
)

server.registerTool(
  'list_tags',
  {
    description:
      'List existing tags on a timeline (name, nodeCount), sorted for reuse. Call after list_timelines before submit_candidates so event tags match existing vocabulary.',
    inputSchema: {
      timelineId: z.string().min(1).describe('Target timeline id from list_timelines'),
    },
  },
  async ({ timelineId }) => {
    try {
      const config = loadConfig()
      const rows = await apiJson<unknown[]>(
        config,
        'GET',
        `/api/timelines/${encodeURIComponent(timelineId)}/tags`,
      )
      return textResult(rows)
    } catch (err) {
      return errorResult(err)
    }
  },
)

server.registerTool(
  'list_nodes',
  {
    description:
      'List formal timeline nodes (confirmed events) for analysis or dedupe before submit_candidates. Ordered by occurredAt ascending. Optional filters: keyword, tag, phaseId, from, to (ISO-8601). Does not create or modify nodes.',
    inputSchema: {
      timelineId: z.string().min(1).describe('Target timeline id from list_timelines'),
      keyword: z
        .string()
        .optional()
        .describe('Case-insensitive match on title, summary, or tags'),
      tag: z.string().optional().describe('Exact tag match (case-insensitive)'),
      phaseId: z.string().optional().describe('Filter by phase id from list_phases'),
      from: z
        .string()
        .optional()
        .describe('Inclusive lower bound on occurredAt (ISO-8601)'),
      to: z
        .string()
        .optional()
        .describe('Inclusive upper bound on occurredAt (ISO-8601)'),
    },
  },
  async ({ timelineId, keyword, tag, phaseId, from, to }) => {
    try {
      const config = loadConfig()
      const qs = new URLSearchParams()
      if (keyword) qs.set('keyword', keyword)
      if (tag) qs.set('tag', tag)
      if (phaseId) qs.set('phaseId', phaseId)
      if (from) qs.set('from', from)
      if (to) qs.set('to', to)
      const query = qs.toString()
      const path = `/api/timelines/${encodeURIComponent(timelineId)}/nodes${
        query ? `?${query}` : ''
      }`
      const rows = await apiJson<unknown[]>(config, 'GET', path)
      return textResult(rows)
    } catch (err) {
      return errorResult(err)
    }
  },
)

server.registerTool(
  'list_candidates',
  {
    description:
      'List pending ingest candidates for a timeline (default status=candidate). Does not confirm or reject.',
    inputSchema: {
      timelineId: z.string().min(1),
      status: z
        .enum(['candidate', 'confirmed', 'rejected'])
        .optional()
        .describe('Defaults to candidate'),
    },
  },
  async ({ timelineId, status }) => {
    try {
      const config = loadConfig()
      const qs = new URLSearchParams()
      qs.set('status', status ?? 'candidate')
      const rows = await apiJson<unknown[]>(
        config,
        'GET',
        `/api/timelines/${encodeURIComponent(timelineId)}/ingest/candidates?${qs}`,
      )
      return textResult(rows)
    } catch (err) {
      return errorResult(err)
    }
  },
)

server.registerTool(
  'submit_candidates',
  {
    description:
      'Submit structured timeline event drafts into the ChronoSpine candidate pool (sourceType=agent). Pass events earliest-first by publishedAtNormalized (undated last); server also reorders. Human review in the app is required before nodes are created. Do not call confirm.',
    inputSchema: {
      timelineId: z.string().min(1),
      provenance: z
        .object({
          producer: z.string().optional().describe('Defaults to cursor'),
          model: z.string().nullable().optional(),
          tool: z.string().optional().describe('Defaults to chronospine-mcp'),
          runId: z.string().nullable().optional(),
          conversationId: z.string().nullable().optional(),
        })
        .optional(),
      events: z.array(eventSchema).min(1).max(50),
    },
  },
  async ({ timelineId, provenance, events }) => {
    try {
      const config = loadConfig()
      const result = await apiJson<unknown>(config, 'POST', '/api/ingest/candidates', {
        timelineId,
        sourceType: 'agent',
        provenance: {
          producer: provenance?.producer ?? 'cursor',
          model: provenance?.model ?? null,
          tool: provenance?.tool ?? 'chronospine-mcp',
          runId: provenance?.runId ?? null,
          conversationId: provenance?.conversationId ?? null,
        },
        events,
      })
      return textResult(result)
    } catch (err) {
      return errorResult(err)
    }
  },
)

async function main() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
