import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  getJsonUrl,
  extractCommentIdFromUrl,
  formatCommentWithReplies,
  findCommentById,
  parseRedditThread,
} from './reddit'

describe('reddit.ts utilities', () => {
  describe('getJsonUrl', () => {
    it('appends .json to plain URL', () => {
      const url = 'https://reddit.com/r/example/comments/abc123/title'
      expect(getJsonUrl(url)).toBe('https://reddit.com/r/example/comments/abc123/title.json')
    })

    it('removes trailing slash before appending .json', () => {
      const url = 'https://reddit.com/r/example/comments/abc123/title/'
      expect(getJsonUrl(url)).toBe('https://reddit.com/r/example/comments/abc123/title.json')
    })

    it('preserves query string after .json', () => {
      const url = 'https://reddit.com/r/example/comments/abc123/title?sort=top'
      expect(getJsonUrl(url)).toBe('https://reddit.com/r/example/comments/abc123/title.json?sort=top')
    })

    it('inserts .json before query string with trailing slash', () => {
      const url = 'https://reddit.com/r/example/comments/abc123/title/?sort=top'
      expect(getJsonUrl(url)).toBe('https://reddit.com/r/example/comments/abc123/title.json?sort=top')
    })
  })

  describe('extractCommentIdFromUrl', () => {
    it('extracts comment ID from full Reddit URL', () => {
      const url = 'https://reddit.com/r/example/comments/abc123/title/def456'
      expect(extractCommentIdFromUrl(url)).toBe('def456')
    })

    it('returns null for thread URL without comment segment', () => {
      const url = 'https://reddit.com/r/example/comments/abc123/title'
      expect(extractCommentIdFromUrl(url)).toBeNull()
    })

    it('returns null for non-Reddit URL', () => {
      const url = 'https://example.com/some/path'
      expect(extractCommentIdFromUrl(url)).toBeNull()
    })

    it('extracts comment ID from comment with numeric title', () => {
      const url = 'https://reddit.com/r/sub/comments/123abc/456/def789'
      expect(extractCommentIdFromUrl(url)).toBe('def789')
    })
  })

  describe('formatCommentWithReplies', () => {
    it('formats comment with author, score, and body', () => {
      const comment = {
        data: {
          author: 'TestUser',
          score: 42,
          body: 'This is a test comment',
          replies: null,
          deleted: false,
          removed: false,
        },
      }

      const result = formatCommentWithReplies(comment)
      expect(result).toContain('TestUser')
      expect(result).toContain('42')
      expect(result).toContain('This is a test comment')
    })

    it('returns empty string for deleted comment', () => {
      const comment = {
        data: {
          body: 'Comment text',
          deleted: true,
          author: 'User',
          score: 0,
          replies: null,
          removed: false,
        },
      }

      expect(formatCommentWithReplies(comment)).toBe('')
    })

    it('returns empty string for removed comment', () => {
      const comment = {
        data: {
          body: 'Comment text',
          removed: true,
          author: 'User',
          score: 0,
          replies: null,
          deleted: false,
        },
      }

      expect(formatCommentWithReplies(comment)).toBe('')
    })

    it('applies indentation based on depth', () => {
      const comment = {
        data: {
          author: 'User',
          score: 10,
          body: 'Test',
          replies: null,
          deleted: false,
          removed: false,
        },
      }

      const depth0 = formatCommentWithReplies(comment, 0)
      const depth2 = formatCommentWithReplies(comment, 2)

      // depth 2 should have 4 spaces of indent (2 * 2 spaces per level)
      expect(depth2).toMatch(/^ {4}/)
      expect(depth0).not.toMatch(/^ {4}/)
    })

    it('includes nested replies in output', () => {
      const comment = {
        data: {
          author: 'Parent',
          score: 100,
          body: 'Parent comment',
          deleted: false,
          removed: false,
          replies: {
            data: {
              children: [
                {
                  data: {
                    author: 'Child',
                    score: 50,
                    body: 'Child comment',
                    replies: null,
                    deleted: false,
                    removed: false,
                  },
                },
              ],
            },
          },
        },
      }

      const result = formatCommentWithReplies(comment)
      expect(result).toContain('Parent')
      expect(result).toContain('Parent comment')
      expect(result).toContain('Child')
      expect(result).toContain('Child comment')
    })

    it('handles null item gracefully', () => {
      const result = formatCommentWithReplies(null)
      expect(result).toBe('')
    })
  })

  describe('findCommentById', () => {
    it('finds comment by data.id match', () => {
      const comments = [
        {
          kind: 't1',
          data: { id: 'abc123', author: 'User1', body: 'Comment 1', score: 10 },
        },
        {
          kind: 't1',
          data: { id: 'def456', author: 'User2', body: 'Comment 2', score: 20 },
        },
      ]

      const result = findCommentById(comments, 'def456')
      expect(result?.data.author).toBe('User2')
    })

    it('finds comment by t1_ prefixed data.name match', () => {
      const comments = [
        {
          kind: 't1',
          data: { id: 'abc123', name: 't1_abc123', author: 'User1', body: 'Comment' },
        },
      ]

      const result = findCommentById(comments, 'abc123')
      expect(result?.data.author).toBe('User1')
    })

    it('returns null when comment not found', () => {
      const comments = [
        {
          kind: 't1',
          data: { id: 'abc123', author: 'User1', body: 'Comment' },
        },
      ]

      const result = findCommentById(comments, 'notfound')
      expect(result).toBeNull()
    })

    it('recursively searches nested replies', () => {
      const comments = [
        {
          kind: 't1',
          data: {
            id: 'parent',
            author: 'Parent',
            body: 'Parent comment',
            replies: {
              data: {
                children: [
                  {
                    kind: 't1',
                    data: {
                      id: 'child',
                      author: 'Child',
                      body: 'Child comment',
                      replies: null,
                    },
                  },
                ],
              },
            },
          },
        },
      ]

      const result = findCommentById(comments, 'child')
      expect(result?.data.author).toBe('Child')
    })

    it('handles mixed kind types (t1, t2, t3)', () => {
      const comments = [
        { kind: 't2', data: { id: 'user1', name: 't2_user1', author: 'User' } },
        { kind: 't1', data: { id: 'comment1', name: 't1_comment1', author: 'Commenter' } },
        { kind: 't3', data: { id: 'post1', name: 't3_post1', author: 'Poster' } },
      ]

      expect(findCommentById(comments, 'user1')?.data.author).toBe('User')
      expect(findCommentById(comments, 'comment1')?.data.author).toBe('Commenter')
      expect(findCommentById(comments, 'post1')?.data.author).toBe('Poster')
    })

    it('skips null or malformed items', () => {
      const comments = [
        null,
        undefined,
        { kind: 't1' }, // missing data
        {
          kind: 't1',
          data: { id: 'valid', author: 'ValidUser', body: 'Comment' },
        },
      ]

      const result = findCommentById(comments as any, 'valid')
      expect(result?.data.author).toBe('ValidUser')
    })
  })

  describe('parseRedditThread', () => {
    beforeEach(() => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          json: async () => [
            {
              data: {
                children: [
                  {
                    data: {
                      title: 'Test Post',
                      author: 'OP',
                      subreddit: 'test',
                      score: 100,
                      created_utc: 1000000000,
                      selftext: 'Post content',
                    },
                  },
                ],
              },
            },
            {
              data: {
                children: [
                  {
                    kind: 't1',
                    data: {
                      author: 'Commenter',
                      score: 50,
                      body: 'Great post!',
                      replies: null,
                      deleted: false,
                      removed: false,
                    },
                  },
                ],
              },
            },
          ],
        })
      )
    })

    it('fetches and formats whole thread when no commentUrl provided', async () => {
      const result = await parseRedditThread('https://reddit.com/r/test/comments/abc123/test')
      expect(result).toContain('# Reddit Thread: Test Post')
      expect(result).toContain('## Top Comments')
      expect(result).toContain('Great post!')
    })

    it('throws error when fetch fails', async () => {
      vi.mocked(fetch).mockRejectedValueOnce(new Error('Network error'))

      await expect(parseRedditThread('https://reddit.com/r/test/comments/abc123/test')).rejects.toThrow('Network error')
    })

    it('throws error when response is not ok', async () => {
      vi.mocked(fetch).mockResolvedValueOnce({
        ok: false,
        status: 404,
      } as any)

      await expect(parseRedditThread('https://reddit.com/r/test/comments/abc123/test')).rejects.toThrow()
    })
  })
})
