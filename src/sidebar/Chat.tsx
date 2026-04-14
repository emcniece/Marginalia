import React, { useState, useRef, useEffect } from 'react'
import type { ChatMessage } from '@/shared/types'

interface ChatProps {
  initialMessage?: string | null
  initialMessages?: ChatMessage[]
  onMessagesChange?: (messages: ChatMessage[]) => void
}

export default function Chat({ initialMessage, initialMessages, onMessagesChange }: ChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages || [])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const portRef = useRef<browser.runtime.Port | null>(null)

  // Send initial message if provided
  useEffect(() => {
    if (initialMessage && !loading) {
      setInput('')
      handleSendMessage(initialMessage)
    }
  }, [initialMessage])

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const connectToBackground = () => {
    if (!portRef.current) {
      portRef.current = browser.runtime.connect({ name: 'sidebar-chat' })

      portRef.current.onMessage.addListener((response) => {
        if (response.type === 'CHAT_RESPONSE') {
          const { message, isDone } = response.payload
          setMessages((prev) => {
            let updated: ChatMessage[]
            if (prev[prev.length - 1]?.role === 'assistant') {
              updated = [...prev]
              updated[updated.length - 1].content += message
            } else {
              updated = [...prev, { role: 'assistant', content: message }]
            }
            onMessagesChange?.(updated)
            return updated
          })

          if (isDone) {
            setLoading(false)
          }
        } else if (response.type === 'CHAT_ERROR') {
          setError(response.payload.error)
          setLoading(false)
        }
      })

      portRef.current.onDisconnect.addListener(() => {
        portRef.current = null
      })
    }
  }

  const handleSendMessage = async (messageToSend?: string) => {
    const text = messageToSend || input.trim()
    if (!text || loading) return

    setInput('')
    setError(null)
    setLoading(true)

    const newMessages = [...messages, { role: 'user', content: text }]
    setMessages(newMessages)
    onMessagesChange?.(newMessages)

    connectToBackground()

    portRef.current?.postMessage({
      type: 'CHAT_SEND',
      payload: {
        message: text,
        history: messages,
      },
    })
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  return (
    <div style={styles.container}>
      <div style={styles.messagesContainer}>
        {messages.length === 0 && !loading && (
          <div style={styles.emptyState}>
            <p style={styles.emptyStateText}>Start a conversation</p>
          </div>
        )}

        {messages.map((msg, idx) => (
          <div key={idx} style={msg.role === 'user' ? styles.userMessageRow : styles.assistantMessageRow}>
            <div style={msg.role === 'user' ? styles.userMessage : styles.assistantMessage}>
              {formatMessageContent(msg.content)}
            </div>
          </div>
        ))}

        {loading && (
          <div style={styles.assistantMessageRow}>
            <div style={styles.assistantMessage}>
              <span style={styles.loader}>●</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {error && <div style={styles.errorMessage}>{error}</div>}

      <div style={styles.inputContainer}>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Message Claude... (Shift+Enter for newline)"
          style={styles.input}
          disabled={loading}
        />
        <button
          onClick={() => handleSendMessage()}
          disabled={loading || !input.trim()}
          style={styles.sendButton}
          title="Send (Enter)"
        >
          {loading ? '⏳' : '→'}
        </button>
      </div>
    </div>
  )
}

function formatMessageContent(content: string): React.ReactNode {
  const parts: React.ReactNode[] = []
  const lines = content.split('\n')
  let blockquoteLines: string[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // Handle headers
    const headerMatch = line.match(/^(#{1,6})\s+(.+)$/)
    if (headerMatch) {
      const level = headerMatch[1].length
      const text = headerMatch[2]
      const fontSize = Math.max(12, 18 - level * 2)
      parts.push(
        <div key={`header-${i}`} style={{ fontSize, fontWeight: 'bold', marginTop: '8px', marginBottom: '4px' }}>
          {formatInlineMarkdown(text)}
        </div>
      )
      i++
      continue
    }

    // Handle tables
    if (line.includes('|') && i + 1 < lines.length && lines[i + 1].includes('|')) {
      const headerCells = line.split('|').map((cell) => cell.trim()).filter(Boolean)
      const separatorLine = lines[i + 1]
      const isSeparator = separatorLine.split('|').every((cell) => /^[\s\-:]+$/.test(cell))

      if (isSeparator && headerCells.length > 0) {
        const tableRows = [headerCells]
        let j = i + 2

        while (j < lines.length && lines[j].includes('|')) {
          const cells = lines[j].split('|').map((cell) => cell.trim()).filter(Boolean)
          if (cells.length === headerCells.length) {
            tableRows.push(cells)
            j++
          } else {
            break
          }
        }

        parts.push(
          <div key={`table-wrapper-${i}`} style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHeaderRow}>
                  {tableRows[0].map((cell, idx) => (
                    <th key={`th-${idx}`} style={styles.tableHeader}>
                      {formatInlineMarkdown(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows.slice(1).map((row, rowIdx) => (
                  <tr key={`tr-${rowIdx}`} style={rowIdx % 2 === 0 ? styles.tableRow : styles.tableRowAlt}>
                    {row.map((cell, cellIdx) => (
                      <td key={`td-${rowIdx}-${cellIdx}`} style={styles.tableCell}>
                        {formatInlineMarkdown(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
        i = j
        continue
      }
    }

    // Handle blockquotes
    if (line.startsWith('> ')) {
      blockquoteLines.push(line.substring(2))
      if (i === lines.length - 1 || !lines[i + 1].startsWith('> ')) {
        parts.push(
          <div
            key={`blockquote-${i}`}
            style={{
              borderLeft: '3px solid #ccc',
              paddingLeft: '12px',
              marginLeft: '8px',
              color: '#666',
              fontStyle: 'italic',
            }}
          >
            {blockquoteLines.map((bq, idx) => (
              <div key={`bq-${i}-${idx}`}>{formatInlineMarkdown(bq)}</div>
            ))}
          </div>
        )
        blockquoteLines = []
      }
      i++
      continue
    }

    // Handle code blocks
    if (line.startsWith('```')) {
      const codeLines: string[] = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i])
        i++
      }
      parts.push(
        <pre key={`code-${i}`} style={styles.codeBlock}>
          {codeLines.join('\n')}
        </pre>
      )
      i++
      continue
    }

    // Handle lists
    const listMatch = line.match(/^[\s]*[-*+]\s+(.+)$/)
    if (listMatch) {
      parts.push(
        <div key={`li-${i}`} style={{ marginLeft: '16px', marginBottom: '4px' }}>
          • {formatInlineMarkdown(listMatch[1])}
        </div>
      )
      i++
      continue
    }

    // Handle normal lines
    if (line.trim()) {
      parts.push(
        <div key={`text-${i}`} style={{ marginBottom: '4px' }}>
          {formatInlineMarkdown(line)}
        </div>
      )
    } else {
      parts.push(<div key={`space-${i}`} style={{ height: '8px' }} />)
    }
    i++
  }

  return parts.length > 0 ? parts : formatInlineMarkdown(content)
}

function formatInlineMarkdown(text: string): React.ReactNode {
  const boldRegex = /\*\*([^*]+?)\*\*/g
  const italicRegex = /\*([^*]+?)\*/g

  let parts: (string | React.ReactNode)[] = [text]

  parts = parts.flatMap((part) => {
    if (typeof part !== 'string') return part
    const result: (string | React.ReactNode)[] = []
    let lastIdx = 0
    let match

    boldRegex.lastIndex = 0
    while ((match = boldRegex.exec(part)) !== null) {
      if (match.index > lastIdx) {
        result.push(part.substring(lastIdx, match.index))
      }
      result.push(<strong key={`bold-${match.index}`}>{match[1]}</strong>)
      lastIdx = match.index + match[0].length
    }

    if (lastIdx < part.length) {
      result.push(part.substring(lastIdx))
    }

    return result.length > 0 ? result : part
  })

  parts = parts.flatMap((part) => {
    if (typeof part !== 'string') return part
    const result: (string | React.ReactNode)[] = []
    let lastIdx = 0
    let match

    italicRegex.lastIndex = 0
    while ((match = italicRegex.exec(part)) !== null) {
      if (match.index > lastIdx) {
        result.push(part.substring(lastIdx, match.index))
      }
      result.push(<em key={`italic-${match.index}`}>{match[1]}</em>)
      lastIdx = match.index + match[0].length
    }

    if (lastIdx < part.length) {
      result.push(part.substring(lastIdx))
    }

    return result.length > 0 ? result : part
  })

  return parts
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  messagesContainer: {
    flex: 1,
    overflowY: 'auto',
    padding: '12px 0',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  emptyState: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyStateText: {
    color: '#999',
    fontSize: '14px',
  },
  userMessageRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    paddingRight: '12px',
  },
  assistantMessageRow: {
    display: 'flex',
    justifyContent: 'flex-start',
    paddingLeft: '12px',
  },
  userMessage: {
    maxWidth: '80%',
    backgroundColor: '#1a73e8',
    color: 'white',
    padding: '8px 12px',
    borderRadius: '8px',
    fontSize: '13px',
    lineHeight: '1.4',
    wordWrap: 'break-word',
  },
  assistantMessage: {
    maxWidth: '80%',
    backgroundColor: '#f0f0f0',
    color: '#333',
    padding: '8px 12px',
    borderRadius: '8px',
    fontSize: '13px',
    lineHeight: '1.4',
    wordWrap: 'break-word',
  },
  codeBlock: {
    backgroundColor: '#f5f5f5',
    borderRadius: '4px',
    padding: '8px 12px',
    fontFamily: 'monospace',
    fontSize: '12px',
    color: '#333',
    overflowX: 'auto',
    margin: '8px 0',
  },
  tableWrapper: {
    overflowX: 'auto' as const,
    margin: '8px 0',
  },
  table: {
    borderCollapse: 'collapse' as const,
    width: '100%',
    fontSize: '13px',
    minWidth: '300px',
  },
  tableHeaderRow: {
    backgroundColor: '#1a73e8',
  },
  tableHeader: {
    border: '1px solid #1a73e8',
    padding: '10px 12px',
    textAlign: 'left' as const,
    fontWeight: 'bold',
    color: 'white',
  },
  tableRow: {
    backgroundColor: '#fff',
  },
  tableRowAlt: {
    backgroundColor: '#f9f9f9',
  },
  tableCell: {
    border: '1px solid #ddd',
    padding: '10px 12px',
    wordWrap: 'break-word' as const,
    overflowWrap: 'break-word' as const,
  },
  loader: {
    animation: 'blink 1.4s infinite',
    fontSize: '12px',
  },
  inputContainer: {
    display: 'flex',
    gap: '8px',
    padding: '12px',
    borderTop: '1px solid #e5e5e5',
    backgroundColor: '#fafafa',
    flexShrink: 0,
  },
  input: {
    flex: 1,
    padding: '8px 12px',
    border: '1px solid #ccc',
    borderRadius: '6px',
    fontSize: '13px',
    fontFamily: 'inherit',
    resize: 'none',
    maxHeight: '80px',
    lineHeight: '1.4',
  },
  sendButton: {
    padding: '8px 12px',
    backgroundColor: '#1a73e8',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '16px',
  },
  errorMessage: {
    backgroundColor: '#fce8e6',
    color: '#c5221f',
    padding: '8px 12px',
    fontSize: '12px',
    borderTop: '1px solid #f1d0ce',
  },
}
