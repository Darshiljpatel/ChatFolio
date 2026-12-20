import { semanticAdapter } from './semantic-adapter'

export const perplexity = semanticAdapter({
  provider: 'perplexity', siteName: "Perplexity", hosts: ["www.perplexity.ai","perplexity.ai"], experimental: true,
  root: "main, [role=\"main\"]", user: "[data-testid=\"user-message\"], [data-testid=\"query\"]", assistant: "[data-testid=\"assistant-message\"], [data-testid=\"answer\"]",
  content: "[data-testid=\"answer-content\"], .prose", files: "[data-testid=\"file-card\"], [data-testid=\"file-attachment\"], [data-file-name]",
})
