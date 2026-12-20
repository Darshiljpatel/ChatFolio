import { semanticAdapter } from './semantic-adapter'

export const claude = semanticAdapter({
  provider: 'claude', siteName: 'Claude', hosts: ['claude.ai'],
  root: '[data-testid="pane-scroller"], [data-autoscroll-container], main, [role="main"]',
  user: 'user-message, [data-testid="user-message"]',
  assistant: 'assistant-message, [data-testid="assistant-message"], .font-claude-response',
  content: '.cds-user-message-body, .standard-markdown, .font-claude-response-body',
  fileTurn: '[data-test-render-count], [data-turn-id]', files: '[data-testid="file-thumbnail"], [data-testid="artifact-file-card"], [data-file-name]',
})
