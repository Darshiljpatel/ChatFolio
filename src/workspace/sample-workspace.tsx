import { useState } from 'react'
import { WorkspaceView } from './workspace-view'
import type { PreviewFile, PreviewTurn, ScanState } from './workspace-view'

const turns: PreviewTurn[] = [
  {
    id: 'question', role: 'Question', title: 'How do DBMS transactions work?',
    blocks: [{ kind: 'paragraph', text: 'How do DBMS transactions work? Show an account transfer and explain when the changes become permanent.' }],
  },
  {
    id: 'answer', role: 'Answer', title: 'Atomicity and account transfers',
    blocks: [
      { kind: 'paragraph', text: 'A transaction groups changes into a single operation. A transfer commits only after the database records both the debit and the credit. A rollback discards the unfinished changes.' },
      { kind: 'table', caption: 'Transaction ledger', columns: ['Operation', 'Account A', 'Account B'], rows: [
        ['Before transfer', '500', '200'], ['Transfer 75', '−75', '+75'], ['After commit', '425', '275'],
      ] },
      { kind: 'equation', text: '500 + 200 = 425 + 275 = 700' },
      { kind: 'code', language: 'cpp', text: 'const int amount = 75;\nif (balanceA >= amount) {\n    balanceA -= amount;\n    balanceB += amount;\n}' },
    ],
  },
]

const files: PreviewFile[] = [
  { id: 'assistant-file', filename: 'notes.pdf', origin: 'Assistant-generated', detail: 'Sample file card. No original is attached.' },
  { id: 'user-file', filename: 'syllabus.pdf', origin: 'User-uploaded', detail: 'Sample file card. No original is attached.' },
]

const states = {
  ready: { kind: 'ready', label: 'Sample loaded', detail: 'The sample includes two messages and two PDF file cards.' },
  empty: { kind: 'empty', label: 'No items', detail: 'The sample scan found no messages or PDF files.' },
  loading: { kind: 'loading', label: 'Scanning', detail: 'Looking for messages and PDF files in the sample source.' },
  partial: { kind: 'partial', label: 'Partial results', detail: 'The sample is missing part of the answer and one PDF file card.' },
  unsupported: { kind: 'unsupported', label: 'Unsupported page', detail: 'The sample source is not supported.' },
  'permission-lost': { kind: 'permission-lost', label: 'Access lost', detail: 'Access to the sample source has expired.' },
  error: { kind: 'error', label: 'Scan failed', detail: 'The sample scan encountered an error.' },
} satisfies Record<ScanState['kind'], ScanState>

export default function SampleWorkspace({ backHref }: { backHref: string }) {
  const [scenario, setScenario] = useState<keyof typeof states>('ready')
  const partialAnswer = turns[1]
  const partialTurns = partialAnswer ? [{ ...partialAnswer, blocks: partialAnswer.blocks.slice(0, 1) }] : []

  return (
    <WorkspaceView scan={{ ...states[scenario], siteName: 'ChatGPT sample' }} title="Database transactions"
      turns={scenario === 'ready' ? turns : scenario === 'partial' ? partialTurns : []}
      files={scenario === 'ready' ? files : scenario === 'partial' ? files.slice(0, 1) : []}
      toolbarExtra={<>
        <strong>Synthetic sample</strong>
        <label>Scenario{' '}
          <select value={scenario} onChange={(event) => {
            const value = event.currentTarget.value
            if (Object.hasOwn(states, value)) setScenario(value as keyof typeof states)
          }}>
            {Object.entries(states).map(([value, state]) => <option key={value} value={value}>{state.label}</option>)}
          </select>
        </label>
        <a href={backHref}>Back to connected workspace</a>
      </>} />
  )
}
