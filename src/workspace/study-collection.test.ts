import { expect, it } from 'vitest'
import { exportMarkdown } from './markdown'
import { defaultPrintSettings } from './print'
import { moveStudySection } from './study-collection'
import type { StudySection } from './study-collection'

it('keeps overlapping message IDs independent and preserves Markdown fences and section order', () => {
  const sections: StudySection[] = [
    { id: 'one', title: 'First PDF', turns: [{ id: 'same-message', role: 'Answer', title: 'First',
      blocks: [{ kind: 'code', text: 'contains ``` in a comment', language: 'cpp' }] }] },
    { id: 'two', title: 'Second PDF', turns: [{ id: 'same-message', role: 'Answer', title: 'Second',
      blocks: [{ kind: 'table', caption: '', columns: ['Value'], rows: [['Distinct second item']] }] }] },
  ]
  const markdown = exportMarkdown({ title: 'Combined', settings: defaultPrintSettings, date: '', turns: [], sections: moveStudySection(sections, 1, -1) })
  expect(markdown.indexOf('## Second PDF')).toBeLessThan(markdown.indexOf('## First PDF'))
  expect(markdown).toContain('````cpp\ncontains ``` in a comment\n````')
  expect(markdown).toContain('| Distinct second item |')
})
