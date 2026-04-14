// Context menu setup and handlers

export function setupContextMenu() {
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

  // Listen for context menu clicks
  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (!tab?.id) return

    if (info.menuItemId === 'analyze-selection' && info.selectionText) {
      handleAnalyzeContent(tab.id, info.selectionText)
    } else if (info.menuItemId === 'analyze-page') {
      // For page analysis, we need to get the full page text from the content script
      getPageContent(tab.id)
        .then((content) => {
          handleAnalyzeContent(tab.id, content)
        })
        .catch((error) => {
          console.error('Error getting page content:', error)
          // Fallback to a simple message
          handleAnalyzeContent(tab.id, 'Please analyze this page.')
        })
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
    // Open sidebar with initial message
    const message = `Please analyze the following content:\n\n${content}`

    await browser.tabs.sendMessage(tabId, {
      type: 'OPEN_SIDEBAR',
      payload: {
        initialMessage: message,
      },
    })
  } catch (error) {
    console.error('Error opening sidebar:', error)
  }
}
