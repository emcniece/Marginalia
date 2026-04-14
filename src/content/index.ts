// Content script - injected into all pages

console.log('Content script loaded')

// Listen for messages from background
browser.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Content script received:', request.type)
  // Will implement sidebar injection and page text capture in Phase 5
  return true
})
