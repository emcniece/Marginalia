// Context menu setup and handlers

import { parseRedditThread } from './reddit'
import { getActiveProfileId, getProfiles } from '@/shared/storage'

export function setupContextMenu() {
  // Clear existing menu items first
  browser.contextMenus.removeAll()

  // Create "Analyze with Claude" menu item for selections
  browser.contextMenus.create(
    {
      id: 'analyze-selection',
      title: 'Analyze with Claude',
      contexts: ['selection'],
    },
    () => {
      // Ignore errors if menu already exists
      if (browser.runtime.lastError) {
        console.warn('Context menu error:', browser.runtime.lastError)
      }
    }
  )

  // Create "Analyze with Claude" menu item for page
  browser.contextMenus.create(
    {
      id: 'analyze-page',
      title: 'Analyze this page with Claude',
      contexts: ['page'],
    },
    () => {
      if (browser.runtime.lastError) {
        console.warn('Context menu error:', browser.runtime.lastError)
      }
    }
  )

  // Create "Parse Reddit thread" menu item (Reddit only)
  browser.contextMenus.create(
    {
      id: 'parse-reddit',
      title: 'Analyze this Reddit thread with Claude',
      contexts: ['page'],
      documentUrlPatterns: ['*://*.reddit.com/*'],
    },
    () => {
      if (browser.runtime.lastError) {
        console.warn('Context menu error:', browser.runtime.lastError)
      }
    }
  )

  // Listen for context menu clicks
  browser.contextMenus.onClicked.addListener((info, tab) => {
    console.log('Context menu clicked:', info.menuItemId, 'Tab ID:', tab?.id)
    if (!tab?.id) {
      console.warn('No tab ID found')
      return
    }

    if (info.menuItemId === 'analyze-selection' && info.selectionText) {
      console.log('Opening sidebar with selection:', info.selectionText.substring(0, 50))
      handleAnalyzeContent(tab.id, info.selectionText)
    } else if (info.menuItemId === 'analyze-page') {
      console.log('Getting page content...')
      // For page analysis, we need to get the full page text from the content script
      getPageContent(tab.id)
        .then((content) => {
          console.log('Got page content, opening sidebar')
          handleAnalyzeContent(tab.id, content)
        })
        .catch((error) => {
          console.error('Error getting page content:', error)
          // Fallback to a simple message
          handleAnalyzeContent(tab.id, 'Please analyze this page.')
        })
    } else if (info.menuItemId === 'parse-reddit' && tab.url) {
      console.log('Parsing Reddit thread:', tab.url)
      // Check if user clicked on a specific comment
      browser.tabs
        .sendMessage(tab.id, { type: 'GET_LAST_COMMENT_URL' })
        .then((response) => {
          const commentUrl = response?.commentUrl || info.linkUrl
          console.log('Right-click context - commentUrl:', commentUrl)
          handleParseReddit(tab.id, tab.url, commentUrl)
        })
        .catch((error) => {
          console.error('Error getting comment URL:', error)
          handleParseReddit(tab.id, tab.url, info.linkUrl)
        })
    } else {
      console.warn('Unknown menu item:', info.menuItemId)
    }
  })
}

async function getPageContent(tabId: number): Promise<string> {
  try {
    const response = await browser.tabs.sendMessage(tabId, {
      type: 'GET_PAGE_TEXT',
      payload: { includeSelection: false },
    })
    return response.text || ''
  } catch (error) {
    console.error('Error getting page content:', error)
    throw error
  }
}

async function handleAnalyzeContent(tabId: number, content: string) {
  try {
    console.log('handleAnalyzeContent called with content length:', content.length)

    // Get active profile if one is selected
    const activeProfileId = await getActiveProfileId()
    console.log('Active profile ID:', activeProfileId)

    let message = `Please analyze the following content:\n\n${content}`

    if (activeProfileId) {
      const profiles = await getProfiles()
      console.log('Available profiles:', profiles.map((p) => ({ id: p.id, name: p.name })))

      const activeProfile = profiles.find((p) => p.id === activeProfileId)
      console.log('Active profile:', activeProfile)

      if (activeProfile && activeProfile.prompt) {
        message = `${activeProfile.prompt}\n\nContent to analyze:\n\n${content}`
        console.log('Using profile:', activeProfile.name)
      } else {
        console.warn('Profile not found or no prompt defined')
      }
    } else {
      console.log('No active profile selected')
    }

    console.log('Final message to send:', message.substring(0, 100) + '...')

    // Get page title
    const tabs = await browser.tabs.get(tabId)
    const pageTitle = tabs.title || 'Analyzed content'

    console.log('Sending OPEN_SIDEBAR message to tab', tabId)
    const response = await browser.tabs.sendMessage(tabId, {
      type: 'OPEN_SIDEBAR',
      payload: {
        initialMessage: message,
        pageTitle,
      },
    })
    console.log('Sidebar opened successfully:', response)
  } catch (error) {
    console.error('Error opening sidebar:', error)
  }
}

async function handleParseReddit(tabId: number, url: string, commentUrl?: string) {
  try {
    console.log('Starting Reddit thread parse...')
    // Parse the Reddit thread (or specific comment chain if clicked)
    const threadContent = await parseRedditThread(url, commentUrl)
    console.log('Reddit thread parsed successfully, length:', threadContent.length)

    // Get active profile if one is selected
    const activeProfileId = await getActiveProfileId()
    console.log('Active profile ID:', activeProfileId)

    let message = `Please analyze this Reddit thread:\n\n${threadContent}`

    if (activeProfileId) {
      const profiles = await getProfiles()
      console.log('Available profiles:', profiles.map((p) => ({ id: p.id, name: p.name })))

      const activeProfile = profiles.find((p) => p.id === activeProfileId)
      console.log('Active profile:', activeProfile)

      if (activeProfile && activeProfile.prompt) {
        message = `${activeProfile.prompt}\n\nReddit thread to analyze:\n\n${threadContent}`
        console.log('Using profile:', activeProfile.name)
      } else {
        console.warn('Profile not found or no prompt defined')
      }
    } else {
      console.log('No active profile selected')
    }

    console.log('Final message to send:', message.substring(0, 100) + '...')
    console.log('Sending OPEN_SIDEBAR message to tab', tabId)

    // Get page title
    const tabs = await browser.tabs.get(tabId)
    const pageTitle = tabs.title || 'Reddit thread'

    const response = await browser.tabs.sendMessage(tabId, {
      type: 'OPEN_SIDEBAR',
      payload: {
        initialMessage: message,
        pageTitle,
      },
    })
    console.log('Sidebar opened successfully:', response)
  } catch (error) {
    console.error('Error parsing Reddit thread:', error)
    // Still open sidebar but with error message
    const errorMessage = `Failed to parse Reddit thread: ${(error as Error).message}\n\nPlease try again or analyze the page manually.`
    try {
      console.log('Sending error message to sidebar...')
      const tabs = await browser.tabs.get(tabId)
      const pageTitle = tabs.title || 'Reddit thread'
      await browser.tabs.sendMessage(tabId, {
        type: 'OPEN_SIDEBAR',
        payload: {
          initialMessage: errorMessage,
          pageTitle,
        },
      })
    } catch (sidebarError) {
      console.error('Error opening sidebar after parse error:', sidebarError)
    }
  }
}
