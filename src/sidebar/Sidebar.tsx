import React, { useState, useRef, useEffect } from 'react'
import Chat from './Chat'
import ResizeHandle from './ResizeHandle'
import type { ChatMessage, SidebarPosition, Conversation } from '@/shared/types'
import {
  getApiKey,
  getSidebarPosition,
  setSidebarPosition,
  getConversations,
  getCurrentConversationId,
  setCurrentConversationId,
  generateConversationId,
  generateConversationTitle,
  saveConversation,
  deleteConversation,
  getProfiles,
  getActiveProfileId,
  setActiveProfileId,
  saveProfile,
  deleteProfile,
  generateProfileId,
} from '@/shared/storage'
import type { Profile } from '@/shared/types'

export default function Sidebar() {
  console.log('Sidebar component mounted')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [position, setPosition] = useState<SidebarPosition>({ position: 'right' })
  const [apiKeyMissing, setApiKeyMissing] = useState(false)
  const sidebarRef = useRef<HTMLDivElement>(null)
  const [initialMessage, setInitialMessage] = useState<string | null>(null)
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [currentConversationId, setCurrentConversationIdState] = useState<string | null>(null)
  const [pageTitle, setPageTitle] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState(false)
  const [editingTitleValue, setEditingTitleValue] = useState('')
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [activeProfileId, setActiveProfileIdState] = useState<string | null>(null)
  const [showProfileManager, setShowProfileManager] = useState(false)
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null)
  const [newProfileName, setNewProfileName] = useState('')
  const [newProfilePrompt, setNewProfilePrompt] = useState('')
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Load sidebar position and API key on mount
  useEffect(() => {
    const loadSettings = async () => {
      console.log('Loading sidebar settings...')
      const pos = await getSidebarPosition()
      setPosition(pos)
      console.log('Sidebar position:', pos)

      const key = await getApiKey()
      console.log('API key present:', !!key)
      if (!key) {
        setApiKeyMissing(true)
      }

      // Load conversations
      const convs = await getConversations()
      setConversations(convs)
      console.log('Loaded conversations:', convs.length)

      // Load current conversation ID
      const currentId = await getCurrentConversationId()
      setCurrentConversationIdState(currentId || null)

      // Load profiles
      const profs = await getProfiles()
      setProfiles(profs)
      console.log('Loaded profiles:', profs.length)

      // Load active profile ID
      const activeId = await getActiveProfileId()
      setActiveProfileIdState(activeId || null)

      // Listen for initial message from content script
      const handleMessage = (event: MessageEvent) => {
        console.log('Sidebar received message:', event.data.type)
        if (event.data.type === 'INITIAL_MESSAGE') {
          console.log('Setting initial message:', event.data.payload.message.substring(0, 50))
          setInitialMessage(event.data.payload.message)
          if (event.data.payload.pageTitle) {
            setPageTitle(event.data.payload.pageTitle)
          }
        }
      }
      window.addEventListener('message', handleMessage)
      return () => window.removeEventListener('message', handleMessage)
    }
    loadSettings()
  }, [])

  const handlePositionChange = async (newPos: SidebarPosition['position']) => {
    console.log('handlePositionChange called with:', newPos)
    const newPosition = { ...position, position: newPos }
    setPosition(newPosition)
    await setSidebarPosition(newPosition)

    // Notify content script of position change
    console.log('Sending POSITION_CHANGED message to parent:', newPosition)
    window.parent.postMessage(
      { type: 'POSITION_CHANGED', payload: newPosition },
      '*'
    )
  }

  const handleResize = async (newWidth?: number, newHeight?: number) => {
    console.log('handleResize called with width:', newWidth, 'height:', newHeight)
    const newPosition = { ...position }
    if (newWidth) newPosition.width = newWidth
    if (newHeight) newPosition.height = newHeight
    setPosition(newPosition)
    await setSidebarPosition(newPosition)

    // Notify content script of size change
    console.log('Sending resize POSITION_CHANGED message to parent:', newPosition)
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

  const handleNewConversation = async () => {
    const newId = generateConversationId()
    setCurrentConversationIdState(newId)
    await setCurrentConversationId(newId)
    setMessages([])
  }

  const handleLoadConversation = async (conversationId: string) => {
    setCurrentConversationIdState(conversationId)
    await setCurrentConversationId(conversationId)
    const conv = conversations.find((c) => c.id === conversationId)
    if (conv) {
      setMessages(conv.messages)
    }
  }

  const handleDeleteConversation = async (conversationId: string) => {
    await deleteConversation(conversationId)
    const updated = conversations.filter((c) => c.id !== conversationId)
    setConversations(updated)
    if (currentConversationId === conversationId) {
      handleNewConversation()
    }
  }

  const handleSaveConversation = (msgs: ChatMessage[]) => {
    // Debounce saves to prevent duplicates from streaming responses
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }

    saveTimeoutRef.current = setTimeout(async () => {
      // Generate a new conversation ID if we don't have one yet
      let convId = currentConversationId
      if (!convId) {
        convId = generateConversationId()
        setCurrentConversationIdState(convId)
        await setCurrentConversationId(convId)
      }

      // Use page title as default, or generate from first message
      const title = pageTitle || generateConversationTitle(msgs)
      const conversation: Conversation = {
        id: convId,
        title,
        messages: msgs,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
      await saveConversation(conversation)

      // Update local state - use fresh conversations state
      const latestConversations = await getConversations()
      setConversations(latestConversations)
    }, 500) // Debounce by 500ms
  }

  const handleRenameConversation = async (newTitle: string) => {
    if (!currentConversationId || !newTitle.trim()) return

    const conversation = conversations.find((c) => c.id === currentConversationId)
    if (!conversation) return

    const updated = {
      ...conversation,
      title: newTitle.trim(),
      updatedAt: Date.now(),
    }
    await saveConversation(updated)
    setConversations(conversations.map((c) => (c.id === currentConversationId ? updated : c)))
    setEditingTitle(false)
    setEditingTitleValue('')
  }

  const handleSaveProfile = async () => {
    const name = newProfileName.trim()
    const prompt = newProfilePrompt.trim()
    if (!name) return

    if (editingProfile) {
      // Update existing profile
      const updated: Profile = {
        ...editingProfile,
        name,
        prompt,
        updatedAt: Date.now(),
      }
      await saveProfile(updated)
      setProfiles(profiles.map((p) => (p.id === updated.id ? updated : p)))
    } else {
      // Create new profile
      const newProfile: Profile = {
        id: generateProfileId(),
        name,
        prompt,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
      await saveProfile(newProfile)
      setProfiles([...profiles, newProfile])
    }

    setEditingProfile(null)
    setNewProfileName('')
    setNewProfilePrompt('')
  }

  const handleDeleteProfile = async (profileId: string) => {
    await deleteProfile(profileId)
    setProfiles(profiles.filter((p) => p.id !== profileId))
    if (activeProfileId === profileId) {
      setActiveProfileIdState(null)
      await setActiveProfileId(undefined)
    }
  }

  const handleSelectProfile = async (profileId: string | null) => {
    console.log('Selecting profile:', profileId)
    setActiveProfileIdState(profileId)
    await setActiveProfileId(profileId || undefined)
    console.log('Profile selection saved')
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
          {showProfileManager ? (
            <div style={styles.profileManager}>
              <div style={styles.profileManagerHeader}>
                <h3 style={styles.profileManagerTitle}>Manage Profiles</h3>
                <button onClick={() => setShowProfileManager(false)} style={styles.closeButton}>
                  ✕
                </button>
              </div>

              <div style={styles.profileForm}>
                <input
                  type="text"
                  placeholder="Profile name"
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                  style={styles.profileInput}
                />
                <textarea
                  placeholder="Prompt setup for analysis (e.g., 'Analyze this from an academic perspective...')"
                  value={newProfilePrompt}
                  onChange={(e) => setNewProfilePrompt(e.target.value)}
                  style={styles.profileTextarea}
                />
                <button onClick={handleSaveProfile} style={styles.saveProfileButton}>
                  {editingProfile ? 'Update Profile' : 'Create Profile'}
                </button>
                {editingProfile && (
                  <button
                    onClick={() => {
                      setEditingProfile(null)
                      setNewProfileName('')
                      setNewProfilePrompt('')
                    }}
                    style={styles.cancelButton}
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div style={styles.profileList}>
                {profiles.map((profile) => (
                  <div key={profile.id} style={styles.profileItem}>
                    <div>
                      <div style={styles.profileItemName}>{profile.name}</div>
                      <div style={styles.profileItemPrompt}>{profile.prompt.substring(0, 50)}...</div>
                    </div>
                    <div style={styles.profileItemActions}>
                      <button
                        onClick={() => {
                          setEditingProfile(profile)
                          setNewProfileName(profile.name)
                          setNewProfilePrompt(profile.prompt)
                        }}
                        style={styles.editProfileButton}
                      >
                        ✏️
                      </button>
                      <button onClick={() => handleDeleteProfile(profile.id)} style={styles.deleteProfileButton}>
                        🗑️
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div style={styles.profileSelector}>
                <select
                  value={activeProfileId || ''}
                  onChange={(e) => handleSelectProfile(e.target.value || null)}
                  style={styles.profileSelect}
                  title="Select analysis profile"
                >
                  <option value="">No profile</option>
                  {profiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.name}
                    </option>
                  ))}
                </select>
                <button onClick={() => setShowProfileManager(true)} style={styles.manageProfileButton}>
                  ⚙️
                </button>
              </div>
            </>
          )}

          <div style={styles.conversationSelector}>
            {editingTitle ? (
              <>
                <input
                  type="text"
                  value={editingTitleValue}
                  onChange={(e) => setEditingTitleValue(e.target.value)}
                  onBlur={() => handleRenameConversation(editingTitleValue)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleRenameConversation(editingTitleValue)
                    } else if (e.key === 'Escape') {
                      setEditingTitle(false)
                      setEditingTitleValue('')
                    }
                  }}
                  style={styles.titleInput}
                  autoFocus
                />
              </>
            ) : (
              <>
                <select
                  value={currentConversationId || ''}
                  onChange={(e) => {
                    if (e.target.value === 'new') {
                      handleNewConversation()
                    } else if (e.target.value) {
                      handleLoadConversation(e.target.value)
                    }
                  }}
                  style={styles.conversationSelect}
                  title="Select conversation"
                >
                  <option value="new">+ New conversation</option>
                  {conversations.map((conv) => (
                    <option key={conv.id} value={conv.id}>
                      {conv.title || 'Untitled'}
                    </option>
                  ))}
                </select>
                {currentConversationId && conversations.find((c) => c.id === currentConversationId) && (
                  <>
                    <button
                      onClick={() => {
                        const current = conversations.find((c) => c.id === currentConversationId)
                        if (current) {
                          setEditingTitleValue(current.title)
                          setEditingTitle(true)
                        }
                      }}
                      style={styles.editButton}
                      title="Edit conversation title"
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() => handleDeleteConversation(currentConversationId)}
                      style={styles.deleteButton}
                      title="Delete conversation"
                    >
                      🗑️
                    </button>
                  </>
                )}
              </>
            )}
          </div>
          <Chat
            key={currentConversationId || 'new'}
            initialMessage={initialMessage}
            initialMessages={conversations.find((c) => c.id === currentConversationId)?.messages}
            onMessagesChange={handleSaveConversation}
          />
          <ResizeHandle
            position={position.position}
            currentWidth={position.width}
            currentHeight={position.height}
            onResize={handleResize}
          />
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
  profileSelector: {
    display: 'flex',
    gap: '8px',
    padding: '8px 16px',
    borderBottom: '1px solid #e5e5e5',
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
  },
  profileSelect: {
    flex: 1,
    padding: '6px 8px',
    fontSize: '12px',
    border: '1px solid #ccc',
    borderRadius: '4px',
    backgroundColor: 'white',
    cursor: 'pointer',
  },
  manageProfileButton: {
    padding: '6px 8px',
    fontSize: '12px',
    border: '1px solid #ccc',
    borderRadius: '4px',
    backgroundColor: '#f5f5f5',
    cursor: 'pointer',
  },
  profileManager: {
    display: 'flex',
    flexDirection: 'column' as const,
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#f5f5f5',
  },
  profileManagerHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 16px',
    borderBottom: '1px solid #e5e5e5',
  },
  profileManagerTitle: {
    margin: 0,
    fontSize: '16px',
    fontWeight: 600,
  },
  profileForm: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '8px',
    padding: '12px 16px',
    borderBottom: '1px solid #e5e5e5',
  },
  profileInput: {
    padding: '8px 12px',
    fontSize: '13px',
    border: '1px solid #ccc',
    borderRadius: '4px',
  },
  profileTextarea: {
    padding: '8px 12px',
    fontSize: '12px',
    border: '1px solid #ccc',
    borderRadius: '4px',
    fontFamily: 'inherit',
    minHeight: '60px',
    resize: 'vertical' as const,
  },
  saveProfileButton: {
    padding: '8px 12px',
    backgroundColor: '#1a73e8',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '13px',
  },
  cancelButton: {
    padding: '8px 12px',
    backgroundColor: '#f5f5f5',
    color: '#333',
    border: '1px solid #ccc',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '13px',
  },
  profileList: {
    flex: 1,
    overflowY: 'auto' as const,
    padding: '8px 16px',
  },
  profileItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px',
    marginBottom: '8px',
    backgroundColor: 'white',
    borderRadius: '4px',
    border: '1px solid #ddd',
  },
  profileItemName: {
    fontWeight: 'bold',
    fontSize: '13px',
    marginBottom: '4px',
  },
  profileItemPrompt: {
    fontSize: '11px',
    color: '#666',
  },
  profileItemActions: {
    display: 'flex',
    gap: '4px',
  },
  editProfileButton: {
    padding: '4px 8px',
    fontSize: '12px',
    border: '1px solid #ccc',
    borderRadius: '3px',
    backgroundColor: 'white',
    cursor: 'pointer',
  },
  deleteProfileButton: {
    padding: '4px 8px',
    fontSize: '12px',
    border: '1px solid #ccc',
    borderRadius: '3px',
    backgroundColor: 'white',
    cursor: 'pointer',
  },
  conversationSelector: {
    display: 'flex',
    gap: '8px',
    padding: '8px 16px',
    borderBottom: '1px solid #e5e5e5',
    backgroundColor: '#fafafa',
    alignItems: 'center',
  },
  conversationSelect: {
    flex: 1,
    padding: '6px 8px',
    fontSize: '12px',
    border: '1px solid #ccc',
    borderRadius: '4px',
    backgroundColor: 'white',
    cursor: 'pointer',
  },
  titleInput: {
    flex: 1,
    padding: '6px 8px',
    fontSize: '12px',
    border: '1px solid #1a73e8',
    borderRadius: '4px',
    backgroundColor: 'white',
  },
  editButton: {
    padding: '6px 8px',
    fontSize: '12px',
    border: '1px solid #ccc',
    borderRadius: '4px',
    backgroundColor: '#fafafa',
    cursor: 'pointer',
  },
  deleteButton: {
    padding: '6px 8px',
    fontSize: '12px',
    border: '1px solid #ccc',
    borderRadius: '4px',
    backgroundColor: '#fafafa',
    cursor: 'pointer',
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
