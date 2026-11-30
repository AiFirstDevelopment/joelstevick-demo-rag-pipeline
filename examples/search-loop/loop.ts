// Copyright (c) 2026 Joel Stevick
// SPDX-License-Identifier: MIT
// Licensed under the MIT License: https://opensource.org/licenses/MIT

// Agentic search over the demo's documents: Claude with tool use, reaching the documents only through the MCP
// server's read-only tools. Claude decides what to search for, reads the passages, searches again with other
// words if it needs to, and answers with the file and page of each fact. This file is the loop; main.ts connects
// it to the deployed server with OAuth and runs it from the command line.
import type { CallToolResult, Client, Tool } from '@modelcontextprotocol/client'

/** The model that searches and answers: the one the demo's own answers use (demo/src/models.ts, ANSWER_MODEL). */
export const MODEL = 'claude-sonnet-5-5'

/** At most this many model calls for one question, so a model that keeps searching is stopped. */
export const MAX_TURNS = 8

const SYSTEM = [
  "Answer the user's question from their uploaded documents only.",
  'Use the tools to search them. Search again with different words when the first passages do not settle the question.',
  'Then answer in a few sentences, giving the file and page for each fact.',
  'If the documents do not say, say so; never answer from your own knowledge.',
].join(' ')

// The parts of a Messages API reply this loop reads.
export interface ToolUse { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
export type Block = { type: 'text'; text: string } | ToolUse | { type: string }
export interface Reply { content: Block[]; stop_reason: string | null }

/** One Messages API call. main.ts passes the real one (`anthropic`); a test passes a scripted one. */
export type CallModel = (body: Record<string, unknown>) => Promise<Reply>

/** One step the loop took, for the caller to show as it happens. */
export interface Step { tool: string; input: Record<string, unknown>; isError: boolean }

export interface Answer { answer: string; steps: Step[]; turns: number }

/** Asks `question` of the documents behind `mcp`, letting the model call the server's read-only tools. */
export async function searchLoop(question: string, mcp: Client, callModel: CallModel, onStep: (step: Step) => void = () => {}): Promise<Answer> {
  // Offer the model only the tools the server marks read-only: it may search, never remove.
  const { tools } = await mcp.listTools()
  const readOnly = tools.filter((tool) => tool.annotations?.readOnlyHint === true)
  const allowed = new Set(readOnly.map((tool) => tool.name))

  const messages: { role: 'user' | 'assistant'; content: unknown }[] = [{ role: 'user', content: question }]
  const steps: Step[] = []

  for (let turn = 1; turn <= MAX_TURNS; turn++) {
    const reply = await callModel({ model: MODEL, max_tokens: 2048, system: SYSTEM, tools: readOnly.map(asModelTool), messages })
    messages.push({ role: 'assistant', content: reply.content })

    // No tool call: the model has answered.
    const calls = reply.content.filter((block): block is ToolUse => block.type === 'tool_use')
    if (reply.stop_reason !== 'tool_use' || calls.length === 0) return { answer: textOf(reply.content), steps, turns: turn }

    // Run each tool call on the MCP server, and hand every result back in one user message.
    const results = []
    for (const call of calls) {
      const result: CallToolResult = allowed.has(call.name)
        ? (await mcp.callTool({ name: call.name, arguments: call.input })) as CallToolResult
        : { content: [{ type: 'text', text: `${call.name} is not offered to this loop.` }], isError: true }

      const step = { tool: call.name, input: call.input, isError: result.isError === true }
      steps.push(step)
      onStep(step)
      results.push({ type: 'tool_result', tool_use_id: call.id, content: resultText(result), is_error: step.isError })
    }
    messages.push({ role: 'user', content: results })
  }

  return { answer: `Stopped after ${MAX_TURNS} model calls without an answer.`, steps, turns: MAX_TURNS }
}

/** An MCP tool as the Messages API takes it: the same name, description and JSON Schema. */
function asModelTool(tool: Tool) {
  return { name: tool.name, description: tool.description ?? '', input_schema: tool.inputSchema }
}

/** A tool result as text for the model: each passage, and the address of each linked page. */
function resultText(result: CallToolResult): string {
  return result.content
    .map((item) => (item.type === 'text' ? item.text : item.type === 'resource_link' ? `(${item.name}: ${item.uri})` : ''))
    .filter(Boolean)
    .join('\n\n')
}

function textOf(content: Block[]): string {
  return content.map((block) => (block.type === 'text' ? (block as { text: string }).text : '')).join('').trim()
}

/** The real Messages API call. */
export function anthropic(apiKey: string): CallModel {
  return async (body) => {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!response.ok) throw new Error(`Anthropic API ${response.status}: ${await response.text()}`)
    return (await response.json()) as Reply
  }
}
