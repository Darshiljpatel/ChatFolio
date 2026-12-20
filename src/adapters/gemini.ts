import { semanticAdapter } from './semantic-adapter'

export const gemini = semanticAdapter({
  provider: 'gemini', siteName: 'Gemini', hosts: ['gemini.google.com'],
  root: 'chat-window, main, [role="main"]', user: 'user-query', assistant: 'model-response',
  content: 'message-content, .query-text', files: 'file-attachment, [data-test-id="file-card"], [data-file-name]',
})
