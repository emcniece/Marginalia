// Content script - injected into all pages
// Manages sidebar injection and communication

import { getSidebarPosition, setSidebarPosition, isSidebarOpen, setSidebarOpen } from '@/shared/storage'

console.log('Content script loaded')

let sidebarIframe: HTMLIFrameElement | null = null
let lastRightClickedCommentUrl: string | null = null

// Detect right-clicks on Reddit comments
if (window.location.hostname.includes('reddit.com')) {
  document.addEventListener('contextmenu', (event) => {
    const target = event.target as HTMLElement

    // Find the closest comment element - look for the div with a comment/post ID
    // IDs can be t1_xxx (comments), t2_xxx (posts), etc., with potential suffixes like "-post-rtjson-content"
    let commentElement = target.closest('[id*="t1_"], [id*="t2_"], [id*="t3_"]')

    if (!commentElement) {
      lastRightClickedCommentUrl = null
      return
    }

    // Extract comment ID from the element's ID
    // Format examples: t1_og2rm8q, t1_og3yaw2-post-rtjson-content, t2_xxx
    const elementId = commentElement.id
    if (elementId) {
      // Extract the ID part (between t1_/t2_/t3_ and any trailing text)
      // Match pattern like "t1_og2rm8q" or "t1_og3yaw2-post-rtjson-content"
      const match = elementId.match(/t[1-3]_([a-z0-9]+)/i)
      if (match) {
        const commentId = match[1]
        // Store the ID, we'll use the page JSON to fetch it
        lastRightClickedCommentUrl = `COMMENT_ID:${commentId}`
        console.log('Detected right-click on comment with ID:', commentId, 'from element:', elementId)
      }
    }
  })
}

// Initialize sidebar on script load
initializeSidebar()

async function initializeSidebar() {
  // Don't auto-show sidebar on page load; only show when explicitly opened via context menu or popup
  // const isOpen = await isSidebarOpen()
  // if (isOpen) {
  //   showSidebar()
  // }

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
              payload: {
                message: request.payload.initialMessage,
                pageTitle: request.payload.pageTitle || document.title,
              },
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
    } else if (request.type === 'GET_LAST_COMMENT_URL') {
      sendResponse({ commentUrl: lastRightClickedCommentUrl })
      lastRightClickedCommentUrl = null // Clear after use
      return true
    }
  })
}

function applySidebarPosition(position: any) {
  if (!sidebarIframe) return

  console.log('Applying position:', position.position, 'width:', position.width, 'height:', position.height)

  // Reset all position styles
  sidebarIframe.style.left = ''
  sidebarIframe.style.right = ''
  sidebarIframe.style.top = ''
  sidebarIframe.style.bottom = ''
  sidebarIframe.style.width = ''
  sidebarIframe.style.height = ''

  if (position.position === 'left') {
    sidebarIframe.style.left = '0'
    sidebarIframe.style.top = '0'
    sidebarIframe.style.height = '100vh'
    sidebarIframe.style.width = (position.width || 350) + 'px'
  } else if (position.position === 'right') {
    sidebarIframe.style.right = '0'
    sidebarIframe.style.top = '0'
    sidebarIframe.style.height = '100vh'
    sidebarIframe.style.width = (position.width || 350) + 'px'
  } else if (position.position === 'bottom') {
    sidebarIframe.style.bottom = '0'
    sidebarIframe.style.left = '0'
    sidebarIframe.style.right = '0'
    sidebarIframe.style.width = '100%'
    sidebarIframe.style.height = (position.height || 300) + 'px'
  }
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
  sidebarIframe.style.position = 'fixed'
  sidebarIframe.style.zIndex = '2147483647'
  sidebarIframe.style.top = '0'
  sidebarIframe.style.border = 'none'
  sidebarIframe.style.boxShadow = '-2px 0 8px rgba(0, 0, 0, 0.15)'
  sidebarIframe.style.borderRadius = '0'
  sidebarIframe.style.fontFamily = 'system-ui, -apple-system, sans-serif'

  applySidebarPosition(position)

  document.body.appendChild(sidebarIframe)
  await setSidebarOpen(true)

  // Listen for messages from sidebar iframe
  window.addEventListener('message', async (event) => {
    if (event.source !== sidebarIframe?.contentWindow) return

    console.log('Content script received message from sidebar:', event.data.type)
    if (event.data.type === 'POSITION_CHANGED') {
      console.log('Updating sidebar position:', event.data.payload)
      const newPosition = event.data.payload
      await setSidebarPosition(newPosition)
      applySidebarPosition(newPosition)
    } else if (event.data.type === 'CLOSE_SIDEBAR') {
      console.log('Closing sidebar')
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
