// Content script - injected into all pages
// Manages sidebar injection and communication

import { getSidebarPosition, setSidebarPosition, isSidebarOpen, setSidebarOpen } from '@/shared/storage'

console.log('Content script loaded')

let sidebarIframe: HTMLIFrameElement | null = null

// Initialize sidebar on script load
initializeSidebar()

async function initializeSidebar() {
  const isOpen = await isSidebarOpen()
  if (isOpen) {
    showSidebar()
  }

  // Listen for messages from background to open sidebar
  browser.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'OPEN_SIDEBAR') {
      showSidebar()
      if (request.payload?.initialMessage) {
        // Send initial message to sidebar after it loads
        setTimeout(() => {
          sidebarIframe?.contentWindow?.postMessage(
            {
              type: 'INITIAL_MESSAGE',
              payload: { message: request.payload.initialMessage },
            },
            '*'
          )
        }, 100)
      }
    } else if (request.type === 'CLOSE_SIDEBAR') {
      hideSidebar()
    } else if (request.type === 'GET_PAGE_TEXT') {
      const text = request.payload?.includeSelection
        ? window.getSelection()?.toString() || document.body.innerText
        : document.body.innerText
      sendResponse({ text })
      return true
    }
  })
}

async function showSidebar() {
  if (sidebarIframe) {
    sidebarIframe.style.display = 'block'
    return
  }

  const position = await getSidebarPosition()

  // Create iframe container
  sidebarIframe = document.createElement('iframe')
  sidebarIframe.id = 'claude-sidebar'
  sidebarIframe.src = browser.runtime.getURL('src/sidebar/index.html')
  sidebarIframe.style.cssText = `
    all: initial;
    position: fixed;
    z-index: 2147483647;
    top: 0;
    ${position.position === 'left' ? `left: 0;` : position.position === 'right' ? `right: 0;` : ''}
    ${position.position === 'bottom' ? `bottom: 0; width: 100%;` : ''}
    width: ${position.width || 350}px;
    height: ${position.position === 'bottom' ? (position.height || 300) + 'px' : '100vh'};
    border: none;
    box-shadow: -2px 0 8px rgba(0, 0, 0, 0.15);
    border-radius: 0;
    font-family: system-ui, -apple-system, sans-serif;
  `

  document.body.appendChild(sidebarIframe)
  await setSidebarOpen(true)

  // Listen for messages from sidebar iframe
  window.addEventListener('message', async (event) => {
    if (event.source !== sidebarIframe?.contentWindow) return

    if (event.data.type === 'POSITION_CHANGED') {
      const newPosition = event.data.payload
      await setSidebarPosition(newPosition)
    } else if (event.data.type === 'CLOSE_SIDEBAR') {
      hideSidebar()
    }
  })
}

async function hideSidebar() {
  if (sidebarIframe) {
    sidebarIframe.style.display = 'none'
    await setSidebarOpen(false)
  }
}

// Allow iframe to receive messages
window.addEventListener('message', (event) => {
  if (event.source !== sidebarIframe?.contentWindow) return
  // Message handling in sidebar component
})
