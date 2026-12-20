import { afterEach, expect, it, vi } from 'vitest'
import { directDownloadUrl } from './direct-download'
import { downloadState, handleDownload } from './worker-downloads'

const records = vi.hoisted(() => new Map<string, number | null>())
vi.mock('./session-store', () => ({
  sessionDownload: async (session: string, tab: number, key: string, change?: { expected: number | null | undefined; value: number | null | undefined }) => {
    const id = `${session}:${tab}:${key}`
    const previous = records.get(id)
    const updated = !!change && previous === change.expected
    if (updated) {
      if (change.value === undefined) records.delete(id)
      else records.set(id, change.value)
    }
    return { previous, updated }
  },
}))

afterEach(() => { vi.unstubAllGlobals(); records.clear() })

it('restricts direct download destinations and classifies observable completion or interruptions', () => {
  expect(directDownloadUrl('chatgpt.com', 'https://files.oaiusercontent.com/known')).toBeDefined()
  expect(directDownloadUrl('chatgpt.com', 'https://files.oaiusercontent.com.example/known')).toBeUndefined()
  expect(directDownloadUrl('chatgpt.com', 'blob:https://chatgpt.com/example')).toBeUndefined()
  expect(downloadState({ state: 'complete', mime: 'text/html' })).toBe('unexpected-type')
  expect(downloadState({ state: 'complete', mime: 'application/pdf' })).toBe('completed')
  expect(downloadState({ state: 'interrupted', mime: '', error: 'USER_CANCELED' })).toBe('cancelled')
  expect(downloadState({ state: 'interrupted', mime: '', error: 'SERVER_FORBIDDEN' })).toBe('failed')
})

it('denies permission without initiating and prevents two concurrent starts for one file', async () => {
  const download = vi.fn().mockResolvedValue(22)
  const contains = vi.fn().mockResolvedValue(false)
  const search = vi.fn().mockResolvedValue([{ state: 'complete', mime: 'application/pdf' }])
  vi.stubGlobal('chrome', { permissions: { contains }, downloads: { download, search } })
  const args = ['session', 2, 'capture:file', async () => 'https://files.oaiusercontent.com/known'] as const
  expect(await handleDownload(...args)).toEqual({ type: 'error', code: 'permission-denied' })
  expect(download).not.toHaveBeenCalled()
  contains.mockResolvedValue(true)
  const statuses = await Promise.all([handleDownload(...args), handleDownload(...args)])
  expect(statuses).toContainEqual({ type: 'download-status', status: 'started' })
  expect(download).toHaveBeenCalledOnce()
  vi.resetModules()
  const restarted = (await import('./worker-downloads')).handleDownload
  expect(await restarted(...args)).toEqual({ type: 'download-status', status: 'completed' })
  expect(await restarted('session', 3, 'capture:file')).toEqual({ type: 'download-status', status: 'unknown' })
  expect(search).toHaveBeenLastCalledWith({ id: 22 })
  expect(await handleDownload('session', 2, 'capture:expired', async () => undefined)).toEqual({ type: 'error', code: 'missing-file' })
  expect(download).toHaveBeenCalledOnce()
})
