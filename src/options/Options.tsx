import React, { useState, useEffect } from 'react'
import { getApiKey, setApiKey } from '@/shared/storage'

export default function Options() {
  const [apiKey, setApiKeyState] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [showKey, setShowKey] = useState(false)

  // Load existing API key on mount
  useEffect(() => {
    const loadApiKey = async () => {
      const key = await getApiKey()
      if (key) {
        setApiKeyState(key)
      }
    }
    loadApiKey()
  }, [])

  const handleSave = async () => {
    if (!apiKey.trim()) {
      setMessage({ type: 'error', text: 'API key cannot be empty' })
      return
    }

    setLoading(true)
    setMessage(null)

    try {
      // Send validation request to background service worker
      const response = await browser.runtime.sendMessage({
        type: 'VALIDATE_API_KEY',
        payload: { apiKey },
      })

      if (response.isValid) {
        await setApiKey(apiKey)
        setMessage({ type: 'success', text: 'API key saved and validated successfully!' })
      } else {
        setMessage({ type: 'error', text: response.error || 'Invalid API key. Please check and try again.' })
      }
    } catch (error) {
      setMessage({ type: 'error', text: `Error validating API key: ${(error as Error).message}` })
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave()
    }
  }

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>Claude for Firefox Settings</h1>

      <div style={styles.settingsGroup}>
        <label htmlFor="apiKey" style={styles.label}>
          Claude API Key
        </label>
        <div style={styles.inputWrapper}>
          <input
            id="apiKey"
            type={showKey ? 'text' : 'password'}
            value={apiKey}
            onChange={(e) => setApiKeyState(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="sk-ant-..."
            style={styles.input}
            disabled={loading}
          />
          <button
            onClick={() => setShowKey(!showKey)}
            style={styles.toggleButton}
            disabled={loading}
            title={showKey ? 'Hide key' : 'Show key'}
          >
            {showKey ? '🙈' : '👁️'}
          </button>
        </div>
        <p style={styles.help}>
          Get your API key from{' '}
          <a href="https://console.anthropic.com/account/keys" target="_blank" rel="noopener noreferrer">
            console.anthropic.com
          </a>
        </p>
      </div>

      <button onClick={handleSave} style={styles.saveButton} disabled={loading}>
        {loading ? 'Validating...' : 'Save & Validate'}
      </button>

      {message && (
        <div
          style={{
            ...styles.message,
            ...(message.type === 'success' ? styles.successMessage : styles.errorMessage),
          }}
        >
          {message.type === 'success' ? '✓ ' : '✗ '}
          {message.text}
        </div>
      )}

      <div style={styles.info}>
        <p>Your API key is stored locally and never shared with anyone.</p>
        <p>It's used only to authenticate requests to the Claude API.</p>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: '600px',
    margin: '0 auto',
    padding: '24px',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, sans-serif',
    color: '#333',
  },
  title: {
    fontSize: '24px',
    marginBottom: '24px',
    color: '#1a1a1a',
  },
  settingsGroup: {
    marginBottom: '24px',
  },
  label: {
    display: 'block',
    marginBottom: '8px',
    fontWeight: 500,
    fontSize: '14px',
    color: '#1a1a1a',
  },
  inputWrapper: {
    display: 'flex',
    gap: '8px',
    marginBottom: '8px',
  },
  input: {
    flex: 1,
    padding: '10px 12px',
    fontSize: '14px',
    border: '1px solid #ccc',
    borderRadius: '6px',
    fontFamily: 'monospace',
    boxSizing: 'border-box',
  },
  toggleButton: {
    padding: '10px 12px',
    border: '1px solid #ccc',
    borderRadius: '6px',
    backgroundColor: '#f5f5f5',
    cursor: 'pointer',
    fontSize: '16px',
  },
  help: {
    fontSize: '12px',
    color: '#666',
    margin: '8px 0 0 0',
  },
  saveButton: {
    padding: '10px 20px',
    fontSize: '14px',
    fontWeight: 500,
    backgroundColor: '#1a73e8',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    marginBottom: '16px',
  },
  message: {
    padding: '12px 16px',
    borderRadius: '6px',
    marginBottom: '16px',
    fontSize: '14px',
  },
  successMessage: {
    backgroundColor: '#e6f4ea',
    color: '#137333',
    border: '1px solid #b3e5c9',
  },
  errorMessage: {
    backgroundColor: '#fce8e6',
    color: '#c5221f',
    border: '1px solid #f1d0ce',
  },
  info: {
    backgroundColor: '#f5f5f5',
    padding: '16px',
    borderRadius: '6px',
    fontSize: '13px',
    color: '#666',
  },
}
