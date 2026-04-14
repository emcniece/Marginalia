// Background service worker

import { validateApiKey, streamMessage } from './api'
import { setupContextMenu } from './contextMenu'
import type { ChatMessage } from '@/shared/types'

console.log('Background service worker loaded')

// Listen for extension install/update
browser.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    // Set up context menu
    setupContextMenu()
    // Open options page on first install
    browser.runtime.openOptionsPage()
  } else if (details.reason === 'update') {
    // Set up context menu on update too (in case menu items were removed)
    setupContextMenu()
  }
})

// Listen for messages from popup, sidebar, content scripts, and options page
browser.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Message received:', request.type)

  if (request.type === 'VALIDATE_API_KEY') {
    handleValidateApiKey(request.payload)
      .then((result) => sendResponse(result))
      .catch((error) => sendResponse({ isValid: false, error: error.message }))
    return true
  }

  return true
})

// Listen for persistent connections (for streaming chat messages)
browser.runtime.onConnect.addListener((port) => {
  console.log('Port connected:', port.name)

  port.onMessage.addListener(async (message) => {
    console.log('Message on port:', message.type)

    if (message.type === 'CHAT_SEND') {
      handleStreamingChat(port, message.payload)
    }
  })
})

async function handleValidateApiKey(payload: { apiKey: string }) {
  try {
    const isValid = await validateApiKey(payload.apiKey)
    return { isValid }
  } catch (error) {
    return { isValid: false, error: (error as Error).message }
  }
}

async function handleStreamingChat(port: browser.runtime.Port, payload: { message: string; history?: ChatMessage[] }) {
  try {
    const { message, history = [] } = payload
    console.log('Starting chat stream with message:', message)

    // Stream the response from Claude
    for await (const chunk of streamMessage(message, history)) {
      port.postMessage({
        type: 'CHAT_RESPONSE',
        payload: {
          message: chunk,
          isDone: false,
        },
      })
    }

    // Send final message indicating stream is done
    port.postMessage({
      type: 'CHAT_RESPONSE',
      payload: {
        message: '',
        isDone: true,
      },
    })
  } catch (error) {
    console.error('Error in streaming chat:', error)
    port.postMessage({
      type: 'CHAT_ERROR',
      payload: {
        error: (error as Error).message,
      },
    })
  }
}
