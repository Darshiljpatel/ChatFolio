import { semanticAdapter } from './semantic-adapter'

export const copilot = semanticAdapter({
  provider: 'copilot', siteName: "Microsoft Copilot", hosts: ["copilot.microsoft.com","copilot.cloud.microsoft","copilot.com"], experimental: true,
  root: "main, [role=\"main\"], cib-conversation", user: "[data-testid=\"user-message\"], [data-message-author-role=\"user\"], cib-message[source=\"user\"]", assistant: "[data-testid=\"assistant-message\"], [data-message-author-role=\"assistant\"], cib-message[source=\"bot\"]",
  content: "[data-testid=\"message-content\"], .prose", files: "[data-testid=\"file-attachment\"], [data-testid=\"artifact-file-card\"], [data-file-name]",
})
