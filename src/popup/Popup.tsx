import React, { useState, useRef, useEffect } from 'react'
import type { ChatMessage } from '@/shared/types'
import { getApiKey } from '@/shared/storage'

const POPUP_WIDTH = 400
const POPUP_HEIGHT = 500

export default function Popup() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [apiKeyMissing, setApiKeyMissing] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const portRef = useRef<browser.runtime.Port | null>(null)

  // Check if API key is set on mount
  useEffect(() => {
    const checkApiKey = async () => {
      const key = await getApiKey()
      if (!key) {
        setApiKeyMissing(true)
      }
    }
    checkApiKey()
  }, [])

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const connectToBackground = () => {
    if (!portRef.current) {
      portRef.current = browser.runtime.connect({ name: 'popup-chat' })

      portRef.current.onMessage.addListener((response) => {
        console.log('Received message:', response.type)

        if (response.type === 'CHAT_RESPONSE') {
          const { message, isDone } = response.payload
          setMessages((prev) => {
            if (prev[prev.length - 1]?.role === 'assistant') {
              // Append to last assistant message
              const updated = [...prev]
              updated[updated.length - 1].content += message
              return updated
            } else {
              // New assistant message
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

  const handleSendMessage = async () => {
    if (!input.trim() || loading) return

    // Check API key before sending
    const key = await getApiKey()
    if (!key) {
      setApiKeyMissing(true)
      return
    }

    const userMessage = input.trim()
    setInput('')
    setError(null)
    setLoading(true)

    // Add user message to history
    const newMessages = [...messages, { role: 'user', content: userMessage }]
    setMessages(newMessages)

    // Connect to background and send message
    connectToBackground()

    portRef.current?.postMessage({
      type: 'CHAT_SEND',
      payload: {
        message: userMessage,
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

  const openSettings = () => {
    browser.runtime.openOptionsPage()
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h2 style={styles.title}>Claude</h2>
      </div>

      {apiKeyMissing ? (
        <div style={styles.noKeyContainer}>
          <p style={styles.noKeyText}>API key not configured</p>
          <button onClick={openSettings} style={styles.settingsButton}>
            Open Settings
          </button>
        </div>
      ) : (
        <>
          <div style={styles.messagesContainer}>
            {messages.length === 0 && !loading && (
              <div style={styles.emptyState}>
                <p style={styles.emptyStateText}>Start a conversation</p>
              </div>
            )}

            {messages.map((msg, idx) => (
              <div key={idx} style={msg.role === 'user' ? styles.userMessageRow : styles.assistantMessageRow}>
                <div
                  style={msg.role === 'user' ? styles.userMessage : styles.assistantMessage}
                >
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
              onClick={handleSendMessage}
              disabled={loading || !input.trim()}
              style={styles.sendButton}
              title="Send (Enter)"
            >
              {loading ? '⏳' : '→'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function formatMessageContent(content: string): React.ReactNode {
  // Simple markdown-like formatting
  const parts: React.ReactNode[] = []
  let lastIdx = 0

  // Match code blocks (```...```)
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
  // Simple inline formatting: **bold**, *italic*
  const boldRegex = /\*\*([^*]+?)\*\*/g
  const italicRegex = /\*([^*]+?)\*/g

  let parts: (string | React.ReactNode)[] = [text]

  // Apply bold formatting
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
      result.push(
        <strong key={`bold-${match.index}`}>{match[1]}</strong>
      )
      lastIdx = match.index + match[0].length
    }

    if (lastIdx < part.length) {
      result.push(part.substring(lastIdx))
    }

    return result.length > 0 ? result : part
  })

  // Apply italic formatting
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
      result.push(
        <em key={`italic-${match.index}`}>{match[1]}</em>
      )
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
    width: POPUP_WIDTH,
    height: POPUP_HEIGHT,
    display: 'flex',
    flexDirection: 'column',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    backgroundColor: '#fff',
    color: '#333',
  },
  header: {
    padding: '12px 16px',
    borderBottom: '1px solid #e5e5e5',
    backgroundColor: '#f5f5f5',
  },
  title: {
    margin: 0,
    fontSize: '18px',
    fontWeight: 600,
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
  noKeyContainer: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '16px',
  },
  noKeyText: {
    fontSize: '14px',
    color: '#666',
    margin: 0,
  },
  settingsButton: {
    padding: '8px 16px',
    backgroundColor: '#1a73e8',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '14px',
  },
}

// Add blinking animation
const style = document.createElement('style')
style.textContent = `
  @keyframes blink {
    0%, 20%, 50%, 80%, 100% { opacity: 1; }
    40% { opacity: 0.5; }
    60% { opacity: 0.7; }
  }
`
document.head.appendChild(style)
