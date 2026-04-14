// Claude API client wrapper

import { Anthropic } from '@anthropic-ai/sdk'
import type { ChatMessage } from '@/shared/types'
import { getApiKey } from '@/shared/storage'

let anthropic: Anthropic | null = null

async function getClient(): Promise<Anthropic> {
  if (!anthropic) {
    const apiKey = await getApiKey()
    if (!apiKey) {
      throw new Error('API key not set')
    }
    anthropic = new Anthropic({ apiKey })
  }
  return anthropic
}

export async function validateApiKey(apiKey: string): Promise<boolean> {
  try {
    const client = new Anthropic({ apiKey })
    // Test the API key by fetching models (lightweight call)
    await client.models.list()
    return true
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
    model: 'claude-3-5-sonnet-20241022',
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
