import React, { useState, useRef, useEffect } from 'react'
import Chat from './Chat'
import ResizeHandle from './ResizeHandle'
import type { ChatMessage, SidebarPosition } from '@/shared/types'
import { getApiKey, getSidebarPosition, setSidebarPosition } from '@/shared/storage'

export default function Sidebar() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [position, setPosition] = useState<SidebarPosition>({ position: 'right' })
  const [apiKeyMissing, setApiKeyMissing] = useState(false)
  const sidebarRef = useRef<HTMLDivElement>(null)
  const [initialMessage, setInitialMessage] = useState<string | null>(null)

  // Load sidebar position and API key on mount
  useEffect(() => {
    const loadSettings = async () => {
      const pos = await getSidebarPosition()
      setPosition(pos)

      const key = await getApiKey()
      if (!key) {
        setApiKeyMissing(true)
      }

      // Listen for initial message from content script
      const handleMessage = (event: MessageEvent) => {
        if (event.data.type === 'INITIAL_MESSAGE') {
          setInitialMessage(event.data.payload.message)
        }
      }
      window.addEventListener('message', handleMessage)
      return () => window.removeEventListener('message', handleMessage)
    }
    loadSettings()
  }, [])

  const handlePositionChange = async (newPos: SidebarPosition['position']) => {
    const newPosition = { ...position, position: newPos }
    setPosition(newPosition)
    await setSidebarPosition(newPosition)

    // Notify content script of position change
    window.parent.postMessage(
      { type: 'POSITION_CHANGED', payload: newPosition },
      '*'
    )
  }

  const handleResize = async (newWidth?: number, newHeight?: number) => {
    const newPosition = { ...position }
    if (newWidth) newPosition.width = newWidth
    if (newHeight) newPosition.height = newHeight
    setPosition(newPosition)
    await setSidebarPosition(newPosition)

    // Notify content script of size change
    window.parent.postMessage(
      { type: 'POSITION_CHANGED', payload: newPosition },
      '*'
    )
  }

  const handleClose = () => {
    window.parent.postMessage({ type: 'CLOSE_SIDEBAR' }, '*')
  }

  const openSettings = () => {
    browser.runtime.openOptionsPage()
  }

  return (
    <div ref={sidebarRef} style={styles.container}>
      <div style={styles.header}>
        <h2 style={styles.title}>Claude</h2>
        <div style={styles.headerControls}>
          <select
            value={position.position}
            onChange={(e) => handlePositionChange(e.target.value as any)}
            style={styles.positionSelect}
            title="Change sidebar position"
          >
            <option value="left">← Left</option>
            <option value="right">Right →</option>
            <option value="bottom">↓ Bottom</option>
          </select>
          <button onClick={handleClose} style={styles.closeButton} title="Close sidebar">
            ✕
          </button>
        </div>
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
          <Chat initialMessage={initialMessage} />
          <ResizeHandle position={position.position} onResize={handleResize} />
        </>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    backgroundColor: '#fff',
    color: '#333',
    boxSizing: 'border-box',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 16px',
    borderBottom: '1px solid #e5e5e5',
    backgroundColor: '#f5f5f5',
    minHeight: '44px',
  },
  title: {
    margin: 0,
    fontSize: '18px',
    fontWeight: 600,
  },
  headerControls: {
    display: 'flex',
    gap: '8px',
    alignItems: 'center',
  },
  positionSelect: {
    padding: '6px 8px',
    fontSize: '12px',
    border: '1px solid #ccc',
    borderRadius: '4px',
    backgroundColor: 'white',
    cursor: 'pointer',
  },
  closeButton: {
    padding: '6px 10px',
    fontSize: '14px',
    border: '1px solid #ccc',
    borderRadius: '4px',
    backgroundColor: '#f5f5f5',
    cursor: 'pointer',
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
