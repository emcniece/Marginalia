// Message passing contracts between extension components

import type { ChatMessage } from './types'

// Message types for background ↔ popup/sidebar/content
export type MessageType =
  | 'CHAT_SEND'
  | 'CHAT_RESPONSE'
  | 'CHAT_ERROR'
  | 'GET_PAGE_TEXT'
  | 'PAGE_TEXT_RESPONSE'
  | 'OPEN_SIDEBAR'
  | 'CLOSE_SIDEBAR'
  | 'VALIDATE_API_KEY'
  | 'API_KEY_VALID'
  | 'FETCH_REDDIT_THREAD'
  | 'REDDIT_THREAD_RESPONSE'

export interface SendChatMessage {
  type: 'CHAT_SEND'
  payload: {
    message: string
    history?: ChatMessage[]
  }
}

export interface ChatResponseMessage {
  type: 'CHAT_RESPONSE'
  payload: {
    message: string
    isDone: boolean
  }
}

export interface ChatErrorMessage {
  type: 'CHAT_ERROR'
  payload: {
    error: string
  }
}

export interface GetPageTextMessage {
  type: 'GET_PAGE_TEXT'
  payload: {
    includeSelection: boolean
  }
}

export interface PageTextResponseMessage {
  type: 'PAGE_TEXT_RESPONSE'
  payload: {
    text: string
  }
}

export interface OpenSidebarMessage {
  type: 'OPEN_SIDEBAR'
  payload: {
    initialMessage?: string
  }
}

export interface ValidateApiKeyMessage {
  type: 'VALIDATE_API_KEY'
  payload: {
    apiKey: string
  }
}

export interface ApiKeyValidMessage {
  type: 'API_KEY_VALID'
  payload: {
    isValid: boolean
    error?: string
  }
}

export interface FetchRedditThreadMessage {
  type: 'FETCH_REDDIT_THREAD'
  payload: {
    url: string
  }
}

export interface RedditThreadResponseMessage {
  type: 'REDDIT_THREAD_RESPONSE'
  payload: {
    content: string
  }
}

export type ExtensionMessage =
  | SendChatMessage
  | ChatResponseMessage
  | ChatErrorMessage
  | GetPageTextMessage
  | PageTextResponseMessage
  | OpenSidebarMessage
  | ValidateApiKeyMessage
  | ApiKeyValidMessage
  | FetchRedditThreadMessage
  | RedditThreadResponseMessage
