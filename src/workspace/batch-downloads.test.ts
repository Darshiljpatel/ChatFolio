import { expect, it, vi } from 'vitest'
import { runDirectBatch } from './batch-downloads'
import type { SourceReply } from '../source-contract'
import type { PreviewFile } from './workspace-view'

const file = (id: string, action: PreviewFile['action'] = 'direct'): PreviewFile =>
  ({ id, filename: 'same-name.pdf', origin: 'Assistant-generated', detail: '', action })

it('runs success, cancellation and expiration in order while leaving native controls for the user', async () => {
  const calls: string[] = []
  const replies: Record<string, SourceReply> = {
    one: { type: 'download-status', status: 'completed' }, two: { type: 'download-status', status: 'cancelled' },
    three: { type: 'error', code: 'missing-file' },
  }
  await runDirectBatch([file('one'), file('manual', 'native'), file('two'), file('three')], async (item) => {
    calls.push(item.id)
    return replies[item.id]!
  }, () => false, vi.fn())
  expect(calls).toEqual(['one', 'two', 'three'])
})

it('stops before starting any remaining direct item when explicitly stopped or still awaiting Chrome', async () => {
  for (const stopped of [true, false]) {
    const report = vi.fn()
    const run = vi.fn().mockResolvedValue({ type: 'download-status', status: 'pending' })
    await runDirectBatch([file('one'), file('two')], run, () => stopped, report)
    expect(run).toHaveBeenCalledTimes(stopped ? 0 : 1)
    expect(report).toHaveBeenCalledWith('two', 'Stopped before starting.')
  }
})
