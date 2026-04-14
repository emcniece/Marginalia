// Storage helpers for browser.storage.local

import type { StorageData, SidebarPosition } from './types'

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
