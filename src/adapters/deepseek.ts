import { semanticAdapter } from './semantic-adapter'

export const deepseek = semanticAdapter({
  provider: 'deepseek', siteName: "DeepSeek", hosts: ["chat.deepseek.com"], experimental: true,
  root: "main, [role=\"main\"], [data-testid=\"chat-thread\"]", user: "[data-testid=\"user-message\"], [data-role=\"user\"], [data-message-author-role=\"user\"]", assistant: "[data-testid=\"assistant-message\"], [data-role=\"assistant\"], [data-message-author-role=\"assistant\"]",
  content: ".ds-markdown, [data-testid=\"message-content\"]", files: "[data-testid=\"file-attachment\"], [data-file-name]",
})
