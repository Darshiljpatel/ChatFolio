import type { SiteAdapter } from './site-adapter'
import { chatgpt } from './chatgpt'

export const adapters: readonly SiteAdapter[] = [chatgpt]
