// Reddit thread parsing

export async function parseRedditThread(url: string): Promise<string> {
  try {
    // Convert Reddit URL to JSON endpoint
    let jsonUrl = url
    if (!jsonUrl.endsWith('.json')) {
      jsonUrl = url.replace(/\/$/, '') + '.json'
    }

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
  } catch (error) {
    console.error('Error parsing Reddit thread:', error)
    throw error
  }
}
