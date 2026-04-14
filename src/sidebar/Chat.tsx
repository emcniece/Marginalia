import React, { useState, useRef, useEffect } from 'react'
import type { ChatMessage } from '@/shared/types'

interface ChatProps {
  initialMessage?: string | null
}

export default function Chat({ initialMessage }: ChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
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
            if (prev[prev.length - 1]?.role === 'assistant') {
              const updated = [...prev]
              updated[updated.length - 1].content += message
              return updated
            } else {
              return [...prev, { role: 'assistant', content: message }]
            }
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
  let lastIdx = 0

  const codeBlockRegex = /```([^`]*?)```/g
  let match

  while ((match = codeBlockRegex.exec(content)) !== null) {
    if (match.index > lastIdx) {
      parts.push(
        <span key={`text-${lastIdx}`}>
          {formatInlineMarkdown(content.substring(lastIdx, match.index))}
        </span>
      )
    }
    parts.push(
      <code key={`code-${match.index}`} style={styles.codeBlock}>
        {match[1]}
      </code>
    )
    lastIdx = match.index + match[0].length
  }

  if (lastIdx < content.length) {
    parts.push(
      <span key={`text-${lastIdx}`}>
        {formatInlineMarkdown(content.substring(lastIdx))}
      </span>
    )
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
    padding: '2px 4px',
    fontFamily: 'monospace',
    fontSize: '12px',
    color: '#d63384',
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
