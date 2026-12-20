import type { SiteAdapter } from './site-adapter'
import { chatgpt } from './chatgpt'
import { gemini } from './gemini'
import { claude } from './claude'
import { perplexity } from './perplexity'
import { copilot } from './copilot'
import { deepseek } from './deepseek'
import { grok } from './grok'

export const adapters: readonly SiteAdapter[] = [chatgpt, gemini, claude, perplexity, copilot, deepseek, grok]
