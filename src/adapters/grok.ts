import { semanticAdapter } from './semantic-adapter'

export const grok = semanticAdapter({
  provider: 'grok', siteName: "Grok", hosts: ["grok.com"], experimental: true,
  root: "main, [role=\"main\"]", user: "[data-testid=\"user-message\"], [data-message-author-role=\"user\"]", assistant: "[data-testid=\"assistant-message\"], [data-message-author-role=\"assistant\"]",
  content: "[data-testid=\"message-content\"], .markdown, .prose", files: "[data-testid=\"file-card\"], [data-testid=\"attachment\"], [data-file-name]",
})
