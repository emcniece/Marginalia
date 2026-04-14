// Claude API client wrapper

import { Anthropic } from '@anthropic-ai/sdk'
import type { ChatMessage } from '@/shared/types'
import { getApiKey } from '@/shared/storage'

let anthropic: Anthropic | null = null

// Custom fetch that adds the required header for browser requests
const customFetch = (url: string, options: RequestInit = {}) => {
  const headers = (options.headers as Record<string, string>) || {}
  headers['anthropic-dangerous-direct-browser-access'] = 'true'
  return fetch(url, { ...options, headers })
}

async function getClient(): Promise<Anthropic> {
  if (!anthropic) {
    const apiKey = await getApiKey()
    if (!apiKey) {
      throw new Error('API key not set')
    }
    anthropic = new Anthropic({
      apiKey,
      fetch: customFetch as any,
    })
  }
  return anthropic
}

export async function validateApiKey(apiKey: string): Promise<boolean> {
  try {
    const client = new Anthropic({
      apiKey,
      fetch: customFetch as any,
    })
    // Test the API key by making a simple message call
    const response = await client.messages.create({
      model: 'claude-opus-4-6',
      max_tokens: 10,
      messages: [{ role: 'user', content: 'test' }],
    })
    // If we get a response, the API key is valid
    return !!response.id
  } catch (error) {
    console.error('API key validation failed:', error)
    return false
  }
}

export async function* streamMessage(
  message: string,
  history: ChatMessage[] = []
): AsyncGenerator<string, void, unknown> {
  const client = await getClient()

  const messages = [
    ...history,
    { role: 'user' as const, content: message },
  ]

  const stream = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 1024,
    messages: messages,
    stream: true,
  })

  for await (const event of stream) {
    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
      yield event.delta.text
    }
  }
}
