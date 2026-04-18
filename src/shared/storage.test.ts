import { describe, it, expect } from 'vitest'
import { generateConversationId, generateConversationTitle, generateProfileId } from './storage'
import type { ChatMessage } from './types'

describe('storage.ts generators', () => {
  describe('generateConversationId', () => {
    it('returns a string starting with conv_', () => {
      const id = generateConversationId()
      expect(id).toMatch(/^conv_/)
    })

    it('includes a timestamp in the ID', () => {
      const before = Date.now()
      const id = generateConversationId()
      const after = Date.now()

      // Extract timestamp from ID (conv_<timestamp>_<random>)
      const match = id.match(/^conv_(\d+)_/)
      expect(match).toBeTruthy()

      const timestamp = parseInt(match![1], 10)
      expect(timestamp).toBeGreaterThanOrEqual(before)
      expect(timestamp).toBeLessThanOrEqual(after)
    })

    it('includes a random suffix', () => {
      const id = generateConversationId()
      const match = id.match(/^conv_\d+_(.+)$/)
      expect(match).toBeTruthy()
      expect(match![1].length).toBeGreaterThan(0)
    })

    it('generates unique IDs across multiple calls', () => {
      const id1 = generateConversationId()
      const id2 = generateConversationId()
      expect(id1).not.toBe(id2)
    })
  })

  describe('generateConversationTitle', () => {
    it('returns the content of the first user message', () => {
      const messages: ChatMessage[] = [
        { role: 'assistant', content: 'Hello!' },
        { role: 'user', content: 'This is my question' },
        { role: 'assistant', content: 'Answer' },
      ]

      const title = generateConversationTitle(messages)
      expect(title).toBe('This is my question')
    })

    it('truncates long messages at 50 characters', () => {
      const longMessage = 'a'.repeat(100)
      const messages: ChatMessage[] = [{ role: 'user', content: longMessage }]

      const title = generateConversationTitle(messages)
      expect(title).toHaveLength(50)
      expect(title).toBe('a'.repeat(50))
    })

    it('returns only the first line of multiline messages', () => {
      const messages: ChatMessage[] = [
        { role: 'user', content: 'First line\nSecond line\nThird line' },
      ]

      const title = generateConversationTitle(messages)
      expect(title).toBe('First line')
    })

    it('handles 50-char truncation before newline split', () => {
      const message = 'a'.repeat(60) + '\nSecond line'
      const messages: ChatMessage[] = [{ role: 'user', content: message }]

      const title = generateConversationTitle(messages)
      expect(title).toHaveLength(50)
      expect(title).toBe('a'.repeat(50))
    })

    it('returns "New conversation" when no user messages exist', () => {
      const messages: ChatMessage[] = [
        { role: 'assistant', content: 'Hello!' },
        { role: 'assistant', content: 'Can I help?' },
      ]

      const title = generateConversationTitle(messages)
      expect(title).toBe('New conversation')
    })

    it('returns "New conversation" for empty message list', () => {
      const messages: ChatMessage[] = []
      const title = generateConversationTitle(messages)
      expect(title).toBe('New conversation')
    })

    it('finds first user message even if not the first item', () => {
      const messages: ChatMessage[] = [
        { role: 'assistant', content: 'System message' },
        { role: 'assistant', content: 'Another system message' },
        { role: 'user', content: 'My actual question' },
      ]

      const title = generateConversationTitle(messages)
      expect(title).toBe('My actual question')
    })
  })

  describe('generateProfileId', () => {
    it('returns a string starting with profile_', () => {
      const id = generateProfileId()
      expect(id).toMatch(/^profile_/)
    })

    it('includes a timestamp in the ID', () => {
      const before = Date.now()
      const id = generateProfileId()
      const after = Date.now()

      // Extract timestamp from ID (profile_<timestamp>_<random>)
      const match = id.match(/^profile_(\d+)_/)
      expect(match).toBeTruthy()

      const timestamp = parseInt(match![1], 10)
      expect(timestamp).toBeGreaterThanOrEqual(before)
      expect(timestamp).toBeLessThanOrEqual(after)
    })

    it('includes a random suffix', () => {
      const id = generateProfileId()
      const match = id.match(/^profile_\d+_(.+)$/)
      expect(match).toBeTruthy()
      expect(match![1].length).toBeGreaterThan(0)
    })

    it('generates unique IDs across multiple calls', () => {
      const id1 = generateProfileId()
      const id2 = generateProfileId()
      expect(id1).not.toBe(id2)
    })
  })
})
