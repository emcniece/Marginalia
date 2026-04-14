// Storage helpers for browser.storage.local

import type { StorageData, SidebarPosition, Conversation, ChatMessage, Profile } from './types'

export async function getApiKey(): Promise<string | undefined> {
  const data = await browser.storage.local.get('apiKey')
  return data.apiKey
}

export async function setApiKey(apiKey: string): Promise<void> {
  await browser.storage.local.set({ apiKey })
}

export async function getSidebarPosition(): Promise<SidebarPosition> {
  const data = await browser.storage.local.get('sidebarPosition')
  return data.sidebarPosition || { position: 'right' }
}

export async function setSidebarPosition(position: SidebarPosition): Promise<void> {
  await browser.storage.local.set({ sidebarPosition: position })
}

export async function isSidebarOpen(): Promise<boolean> {
  const data = await browser.storage.local.get('sidebarOpen')
  return data.sidebarOpen ?? false
}

export async function setSidebarOpen(open: boolean): Promise<void> {
  await browser.storage.local.set({ sidebarOpen: open })
}

export async function getAllStorage(): Promise<StorageData> {
  return (await browser.storage.local.get()) as StorageData
}

export async function getConversations(): Promise<Conversation[]> {
  const data = await browser.storage.local.get('conversations')
  return data.conversations || []
}

export async function saveConversation(conversation: Conversation): Promise<void> {
  const conversations = await getConversations()
  const index = conversations.findIndex((c) => c.id === conversation.id)

  if (index >= 0) {
    conversations[index] = conversation
  } else {
    conversations.push(conversation)
  }

  await browser.storage.local.set({ conversations })
}

export async function deleteConversation(conversationId: string): Promise<void> {
  const conversations = await getConversations()
  const filtered = conversations.filter((c) => c.id !== conversationId)
  await browser.storage.local.set({ conversations: filtered })
}

export async function getCurrentConversationId(): Promise<string | undefined> {
  const data = await browser.storage.local.get('currentConversationId')
  return data.currentConversationId
}

export async function setCurrentConversationId(id: string | undefined): Promise<void> {
  if (id === undefined) {
    await browser.storage.local.set({ currentConversationId: null })
  } else {
    await browser.storage.local.set({ currentConversationId: id })
  }
}

export function generateConversationId(): string {
  return `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

export function generateConversationTitle(messages: ChatMessage[]): string {
  // Get first user message as title
  const firstUserMessage = messages.find((m) => m.role === 'user')?.content || 'New conversation'
  return firstUserMessage.substring(0, 50).split('\n')[0]
}

export async function getProfiles(): Promise<Profile[]> {
  const data = await browser.storage.local.get('profiles')
  return data.profiles || []
}

export async function saveProfile(profile: Profile): Promise<void> {
  const profiles = await getProfiles()
  const index = profiles.findIndex((p) => p.id === profile.id)

  if (index >= 0) {
    profiles[index] = profile
  } else {
    profiles.push(profile)
  }

  await browser.storage.local.set({ profiles })
}

export async function deleteProfile(profileId: string): Promise<void> {
  const profiles = await getProfiles()
  const filtered = profiles.filter((p) => p.id !== profileId)
  await browser.storage.local.set({ profiles: filtered })
}

export async function getActiveProfileId(): Promise<string | undefined> {
  const data = await browser.storage.local.get('activeProfileId')
  return data.activeProfileId
}

export async function setActiveProfileId(id: string | undefined): Promise<void> {
  if (id === undefined) {
    await browser.storage.local.set({ activeProfileId: null })
  } else {
    await browser.storage.local.set({ activeProfileId: id })
  }
}

export function generateProfileId(): string {
  return `profile_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}
