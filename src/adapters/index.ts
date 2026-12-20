import type { SiteAdapter } from './site-adapter'
import { chatgpt } from './chatgpt'
import { gemini } from './gemini'
import { claude } from './claude'

export const adapters: readonly SiteAdapter[] = [chatgpt, gemini, claude]
