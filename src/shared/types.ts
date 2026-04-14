// Shared types for the extension

export interface Message {
  type: string
  payload?: unknown
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface SidebarPosition {
  position: 'left' | 'right' | 'bottom'
  width?: number
  height?: number
}

export interface Conversation {
  id: string
  title: string
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
}

export interface Profile {
  id: string
  name: string
  prompt: string
  createdAt: number
  updatedAt: number
}

export interface StorageData {
  apiKey?: string
  sidebarPosition?: SidebarPosition
  sidebarOpen?: boolean
  conversations?: Conversation[]
  currentConversationId?: string
  profiles?: Profile[]
  activeProfileId?: string
}
