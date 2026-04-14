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

export interface StorageData {
  apiKey?: string
  sidebarPosition?: SidebarPosition
  sidebarOpen?: boolean
}
