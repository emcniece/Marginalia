# Marginalia

**Marginalia** brings Claude AI analysis into your browser as contextual annotations. Analyze selected text, entire pages, and Reddit discussions without leaving your current tab. The sidebar panel docks to the left, right, or bottom of your window and keeps Claude's insights just a click away.

Perfect for researchers, writers, developers, and anyone who wants AI-powered analysis of web content on demand.

## Features

### Core Capabilities
- **Sidebar Chat Interface** — Full Claude conversations in a resizable sidebar (dock left, right, or bottom)
- **Context Menu Analysis** — Right-click any selection and choose "Analyze with Claude"
- **Full Page Analysis** — Analyze entire web pages with a single click
- **Toolbar Popup** — Quick access chat window from the toolbar (400×500px)
- **Conversation History** — All conversations are saved to browser storage; load previous chats anytime

### Reddit Integration
- **Reddit Thread Parsing** — Right-click on Reddit threads to analyze structured discussions
- **Targeted Comment Analysis** — Right-click a specific comment to analyze just that comment chain with context
- **Formatted Output** — Posts, comments, and replies are cleanly formatted with author, score, and hierarchy

### Customization
- **Analysis Profiles** — Create custom profiles with system prompts (e.g., "apply my subreddit rules," "analyze for security flaws")
- **Active Profile Selection** — Choose which profile to use before analyzing content
- **Sidebar Positioning** — Position the sidebar on the left, right, or bottom; resize it freely
- **Settings Management** — Dedicated options page for API key management and preferences

### Technical
- **Streaming Responses** — Claude responses stream in real-time for faster feedback
- **Markdown Rendering** — Full markdown support including tables, lists, blockquotes, and code blocks
- **No External Dependencies** — Everything runs locally in your browser; no data sent beyond Claude API

## Installation

### Requirements
- Firefox 120+ (ESR or newer)
- An Anthropic API key (free tier eligible)

### Step 1: Get an API Key

1. Visit [console.anthropic.com](https://console.anthropic.com)
2. Sign in with your Anthropic account (create one if needed)
3. Navigate to **Settings** → **API Keys**
4. Click **Create Key** and give it a name (e.g., "Marginalia")
5. Copy the key to your clipboard (you won't be able to see it again)

### Step 2: Load the Extension

#### Option A: Load from Source (Development)

```bash
# Clone or download the repository
git clone <repo-url>
cd marginalia

# Install dependencies
npm install

# Build the extension
npm run build

# Start development server (in another terminal)
npm run dev
```

Then in Firefox:
1. Go to `about:debugging`
2. Click **This Firefox** in the sidebar
3. Click **Load Temporary Add-on**
4. Select `dist/manifest.json`

The extension will reload automatically when you make code changes.

#### Option B: Manual Installation (Packaged)

If you have a packaged `.xpi` file:
1. Go to `about:addons`
2. Click the gear icon and select **Install Add-on from File**
3. Select the `.xpi` file

### Step 3: Configure Your API Key

1. Click the **Marginalia** icon in your Firefox toolbar
2. Select **Options** (or go to `about:addons` → **Marginalia** → **Preferences**)
3. Paste your Anthropic API key into the text field
4. Click **Save** — the extension will validate the key
5. You'll see a confirmation message on success

## Usage Guide

### Analyze Selected Text
1. Select any text on a webpage
2. Right-click and choose **Analyze with Claude**
3. A sidebar opens with your analysis
4. Continue chatting to refine or ask follow-up questions

### Analyze an Entire Page
1. Right-click anywhere on the page (not on selected text)
2. Choose **Analyze this page with Claude**
3. The extension captures the full page text and sends it to Claude
4. Sidebar opens with the analysis

### Analyze a Reddit Thread
1. Navigate to any Reddit post or comment thread
2. Right-click the post/comment
3. Choose **Analyze this Reddit thread with Claude**
4. The extension parses the thread structure and sends it to Claude
5. View formatted post, comments, and replies in the sidebar

### Use the Toolbar Popup
1. Click the **Marginalia** icon in the toolbar
2. Type a message to start a new conversation with Claude
3. Click **Open Sidebar** to move the conversation to the sidebar for more space
4. Conversations from the popup are saved to history

### Manage Conversations
1. In the sidebar, use the **Conversation** dropdown
2. **New Conversation** — Start fresh
3. **Load Previous** — Select from saved conversations
4. **Delete** — Remove a conversation from history
5. Conversation titles default to the page title and are editable

### Use Analysis Profiles

Profiles let you pre-load custom system prompts to tailor Claude's analysis.

#### Create a Profile
1. Open the sidebar on any page
2. Click the **⚙️** (settings) icon next to the profile dropdown
3. Click **Create Profile**
4. Enter a profile name (e.g., "Subreddit Moderator")
5. Write your system prompt in the textarea (e.g., "Apply r/example's subreddit rules when analyzing content")
6. Click **Save Profile**

#### Use a Profile
1. Open the profile dropdown in the sidebar
2. Select your profile
3. Analyze content — Claude will apply your profile's prompt automatically
4. The profile applies to all analysis types (selections, pages, Reddit)

#### Manage Profiles
1. Click the **⚙️** settings icon
2. **Edit Profile** — Update the name or prompt
3. **Delete Profile** — Remove a profile
4. Only one profile can be active at a time

### Reposition the Sidebar
1. In the sidebar header, select your preferred position: **Left**, **Right**, or **Bottom**
2. The sidebar moves instantly
3. Drag the resize handle (inner edge) to adjust width/height
4. Your preference is saved and persists across sessions

### Close the Sidebar
Click the **Close** (×) button in the sidebar header, or click **Close Sidebar** from the context menu.

## Troubleshooting

### "API key not configured"
- Go to Firefox Settings → Extensions → Marginalia → Preferences
- Paste your Anthropic API key and click **Save**
- Refresh the page where you want to use the extension

### Sidebar doesn't open after analysis
- Check the browser console (F12 → Console tab) for error messages
- Verify your API key is valid and has sufficient credit
- Try analyzing a simpler page (e.g., a plain text page)

### Profile prompt isn't being used
- Make sure you've selected a profile in the sidebar dropdown before analyzing
- Verify the profile has a non-empty prompt text
- Check the background console logs to confirm the profile is loaded

### Conversations aren't saving
- Ensure Firefox allows storage for this site
- Check that `browser.storage.local` permissions are granted
- Try opening the extension options page to verify storage is working

### Extension not appearing in toolbar
- Go to `about:addons`
- Find Marginalia in the list
- Click the menu icon (⋮) and select **Add to Toolbar**

## How It Works

1. **Content Scripts** — Marginalia injects an iframe sidebar into web pages
2. **Message Passing** — Communication between sidebar, background service worker, and content scripts
3. **API Calls** — The background worker forwards your prompts to Claude's API and streams responses back
4. **Local Storage** — All conversations, profiles, and settings are stored locally in Firefox
5. **No Tracking** — Your data never leaves your browser except for API calls to Anthropic

## Keyboard Shortcuts

- **Shift + Alt + M** — Open the Marginalia popup (when available)
- **Ctrl + Shift + X** / **Cmd + Shift + X** — Standard context menu (for right-click analysis)

## Privacy

- ✅ No account required (only Anthropic API key needed)
- ✅ No telemetry or tracking
- ✅ All conversations stored locally in Firefox
- ✅ No third-party services
- ⚠️ Content you analyze is sent to Anthropic's API (subject to their privacy policy)

## Contributing

This is an open-source project. Contributions are welcome!

**To contribute:**
1. Fork the repository
2. Create a feature branch (`git checkout -b feature/my-feature`)
3. Commit your changes (`git commit -m "Add my feature"`)
4. Push to the branch (`git push origin feature/my-feature`)
5. Open a pull request

## License

MIT License — see LICENSE file for details.

## Support

Found a bug or have a feature request? 
- [Open an issue](https://github.com/your-repo/issues)
- [Check existing issues](https://github.com/your-repo/issues) to see if it's already reported
