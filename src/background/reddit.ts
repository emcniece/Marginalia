// Reddit thread parsing

function getJsonUrl(url: string): string {
  // Convert Reddit URL to JSON endpoint
  // Handle query strings properly - append .json before the query string
  const [baseUrl, queryString] = url.split('?')
  let jsonUrl = baseUrl.replace(/\/$/, '') + '.json'
  if (queryString) {
    jsonUrl += '?' + queryString
  }
  return jsonUrl
}

function extractCommentIdFromUrl(url: string): string | null {
  // Extract comment ID from Reddit URL
  // Format: https://reddit.com/r/subreddit/comments/abc123/title/def456
  const match = url.match(/\/comments\/[a-zA-Z0-9]+\/[^/]*\/([a-zA-Z0-9]+)/)
  return match ? match[1] : null
}

export async function parseRedditThread(url: string, commentUrl?: string): Promise<string> {
  try {
    // Check if we have a comment ID (from content script detecting right-click on comment div)
    if (commentUrl && commentUrl.startsWith('COMMENT_ID:')) {
      const commentId = commentUrl.substring('COMMENT_ID:'.length)
      console.log('Fetching specific comment by ID:', commentId)
      return await fetchCommentById(url, commentId)
    }

    // Check if we should fetch a specific comment chain by URL
    if (commentUrl) {
      const commentId = extractCommentIdFromUrl(commentUrl)
      if (commentId) {
        console.log('Fetching specific comment chain:', commentId)
        return await fetchCommentChain(commentUrl, commentId)
      }
    }

    // Otherwise, fetch the whole thread with top comments
    return await fetchWholeThread(url)
  } catch (error) {
    console.error('Error parsing Reddit thread:', error)
    throw error
  }
}

async function fetchCommentById(pageUrl: string, commentId: string): Promise<string> {
  // Construct the proper comment permalink URL
  // Extract subreddit and post ID from the page URL
  // Format: /r/{subreddit}/comments/{postId}/{title}/
  const match = pageUrl.match(/\/r\/([^/]+)\/comments\/([a-zA-Z0-9]+)/)
  if (!match) {
    throw new Error('Could not extract subreddit and post ID from URL')
  }

  const subreddit = match[1]
  const postId = match[2]

  // Construct the comment permalink URL
  const commentUrl = `https://www.reddit.com/r/${subreddit}/comments/${postId}/comment/${commentId}.json`
  console.log('Fetching comment from URL:', commentUrl)

  const response = await fetch(commentUrl)
  if (!response.ok) {
    throw new Error(`Failed to fetch Reddit comment: ${response.status}`)
  }

  const data = await response.json()

  // The response structure for a comment permalink is different
  // It's an array where the first element is the post and second is the comment with context
  if (!Array.isArray(data) || data.length < 2) {
    throw new Error('Invalid Reddit comment data')
  }

  // Extract original post from first element
  const threadData = data[0].data.children[0].data

  // Format original post
  let formattedThread = `# Reddit Thread: ${threadData.title}\n\n`
  formattedThread += `**Author:** ${threadData.author}\n`
  formattedThread += `**Subreddit:** r/${threadData.subreddit}\n`
  formattedThread += `**Score:** ${threadData.score}\n`
  formattedThread += `**Created:** ${new Date(threadData.created_utc * 1000).toLocaleString()}\n\n`

  // Original post content
  formattedThread += `## Original Post\n\n`
  if (threadData.selftext) {
    formattedThread += threadData.selftext + '\n\n'
  } else if (threadData.url) {
    formattedThread += `[Link: ${threadData.url}]\n\n`
  }

  // Format the comment and its replies
  formattedThread += `## Comment Chain\n\n`
  const commentsData = data[1].data.children

  for (const item of commentsData) {
    if (item.kind === 't1' && item.data) {
      formattedThread += formatCommentWithReplies(item)
    }
  }

  return formattedThread
}

function findCommentById(comments: any[], commentId: string): any {
  // Recursively search for a comment with the given ID
  // The commentId passed in is the clean ID without the t1_/t2_/t3_ prefix
  for (const item of comments) {
    if (!item || !item.data) continue

    // Handle both comments (t1) and other content types
    if (item.kind === 't1' || item.kind === 't3' || item.kind === 't2') {
      const data = item.data

      // Check if this matches - can be either:
      // - data.id === commentId (clean ID)
      // - data.name === `t1_${commentId}` (full name with prefix)
      // - data.name === `t2_${commentId}`
      // - data.name === `t3_${commentId}`
      if (data.id === commentId ||
          data.name === `t1_${commentId}` ||
          data.name === `t2_${commentId}` ||
          data.name === `t3_${commentId}`) {
        return item
      }

      // Recursively search replies (for comments)
      if (data.replies && typeof data.replies === 'object' && data.replies.data) {
        const found = findCommentById(data.replies.data.children, commentId)
        if (found) return found
      }
    }
  }
  return null
}

function formatCommentWithReplies(commentItem: any, depth: number = 0): string {
  let result = ''

  if (!commentItem || !commentItem.data) return result

  const comment = commentItem.data
  if (comment.body && !comment.removed && !comment.deleted) {
    const indent = '  '.repeat(depth)
    result += `${indent}**${comment.author || '[deleted]'}** (score: ${comment.score})\n`
    result += `${indent}${comment.body}\n\n`
  }

  // Add replies
  if (comment.replies && typeof comment.replies === 'object' && comment.replies.data) {
    for (const reply of comment.replies.data.children) {
      result += formatCommentWithReplies(reply, depth + 1)
    }
  }

  return result
}

async function fetchCommentChain(commentUrl: string, commentId: string): Promise<string> {
  // Fetch the specific comment and its context
  let jsonUrl = getJsonUrl(commentUrl)

  // Add context to get some parent comments
  jsonUrl += (jsonUrl.includes('?') ? '&' : '?') + 'context=3'

  const response = await fetch(jsonUrl)
  if (!response.ok) {
    throw new Error(`Failed to fetch Reddit comment: ${response.status}`)
  }

  const data = await response.json()

  if (!Array.isArray(data) || data.length < 2) {
    throw new Error('Invalid Reddit comment data')
  }

  // Extract original post from first element
  const threadData = data[0].data.children[0].data
  const commentsData = data[1].data.children

  // Format original post
  let formattedThread = `# Reddit Thread: ${threadData.title}\n\n`
  formattedThread += `**Author:** ${threadData.author}\n`
  formattedThread += `**Subreddit:** r/${threadData.subreddit}\n`
  formattedThread += `**Score:** ${threadData.score}\n`
  formattedThread += `**Created:** ${new Date(threadData.created_utc * 1000).toLocaleString()}\n\n`

  // Original post content
  formattedThread += `## Original Post\n\n`
  if (threadData.selftext) {
    formattedThread += threadData.selftext + '\n\n'
  } else if (threadData.url) {
    formattedThread += `[Link: ${threadData.url}]\n\n`
  }

  // Comment chain
  formattedThread += `## Comment Chain\n\n`
  formatCommentTree(commentsData, (tree) => {
    formattedThread += tree
  })

  return formattedThread
}

async function fetchWholeThread(url: string): Promise<string> {
  // Convert Reddit URL to JSON endpoint
  const jsonUrl = getJsonUrl(url)

  const response = await fetch(jsonUrl)
  if (!response.ok) {
    throw new Error(`Failed to fetch Reddit thread: ${response.status}`)
  }

  const data = await response.json()

  // Extract thread data from Reddit API response
  if (!data || !Array.isArray(data) || data.length < 2) {
    throw new Error('Invalid Reddit thread data')
  }

  const threadData = data[0].data.children[0].data
  const commentsData = data[1].data.children

  // Format original post
  let formattedThread = `# Reddit Thread: ${threadData.title}\n\n`
  formattedThread += `**Author:** ${threadData.author}\n`
  formattedThread += `**Subreddit:** r/${threadData.subreddit}\n`
  formattedThread += `**Score:** ${threadData.score}\n`
  formattedThread += `**Created:** ${new Date(threadData.created_utc * 1000).toLocaleString()}\n\n`

  // Original post content
  formattedThread += `## Original Post\n\n`
  if (threadData.selftext) {
    formattedThread += threadData.selftext + '\n\n'
  } else if (threadData.url) {
    formattedThread += `[Link: ${threadData.url}]\n\n`
  }

  // Top comments
  formattedThread += `## Top Comments\n\n`
  const topComments = commentsData
    .filter((comment) => comment.kind === 't1') // t1 = comment
    .slice(0, 10) // Get top 10 comments
    .map((comment) => comment.data)
    .filter((comment) => comment.body && !comment.removed && !comment.deleted)

  if (topComments.length === 0) {
    formattedThread += '(No comments available)'
  } else {
    topComments.forEach((comment, idx) => {
      formattedThread += `### Comment ${idx + 1}\n`
      formattedThread += `**Author:** ${comment.author || '[deleted]'}\n`
      formattedThread += `**Score:** ${comment.score}\n\n`
      formattedThread += `${comment.body}\n\n`
    })
  }

  return formattedThread
}

function formatCommentTree(comments: any[], appendToThread: (tree: string) => void, depth: number = 0): void {
  // Recursively format comment trees
  let treeString = ''
  for (const item of comments) {
    if (!item || !item.data) continue

    if (item.kind === 't1') {
      // Comment
      const comment = item.data
      if (comment.body && !comment.removed && !comment.deleted) {
        const indent = '  '.repeat(depth)
        treeString += `${indent}**${comment.author || '[deleted]'}** (score: ${comment.score})\n`
        treeString += `${indent}${comment.body}\n\n`
      }

      // Process replies
      if (comment.replies && typeof comment.replies === 'object' && comment.replies.data) {
        formatCommentTree(comment.replies.data.children, (subtree) => {
          treeString += subtree
        }, depth + 1)
      }
    }
  }
  appendToThread(treeString)
}
