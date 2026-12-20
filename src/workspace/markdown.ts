import { safeLink } from '../blocks'
import type { Block, Inline } from '../blocks'
import type { PrintJob } from './print'
import type { PreviewTurn } from './workspace-view'

const escape = (text: string) => text.replace(/[\\`*_{}[\]<>#|~]/g, '\\$&')

function fence(text: string, minimum: number): string {
  let length = minimum
  for (const match of text.matchAll(/`+/g)) length = Math.max(length, match[0].length + 1)
  return '`'.repeat(length)
}

function inlineMarkdown(items: Inline[]): string {
  return items.map((item) => {
    if ('text' in item) {
      if (item.kind === 'math') return `$${item.text}$`
      if (item.kind === 'inline-code') { const mark = fence(item.text, 1); return `${mark} ${item.text} ${mark}` }
      return escape(item.text)
    }
    const body = inlineMarkdown(item.children)
    if (item.kind === 'strong') return `**${body}**`
    if (item.kind === 'emphasis') return `*${body}*`
    const href = 'href' in item ? safeLink(item.href) : undefined
    return href ? `[${body}](<${href}>)` : body
  }).join('')
}

function convert(block: Block): string {
  switch (block.kind) {
    case 'paragraph': return block.inline ? inlineMarkdown(block.inline) : escape(block.text)
    case 'heading': return `${'#'.repeat(Math.min(6, (block.level ?? 1) + 2))} ${block.inline ? inlineMarkdown(block.inline) : escape(block.text)}`
    case 'quote': {
      const body = block.children.map(convert).join('\n\n')
      if (block.title) return `#### ${escape(block.title)}\n\n${body.split('\n').map((line) => `> ${line}`).join('\n')}`
      return body.split('\n').map((line) => `> ${line}`).join('\n')
    }
    case 'equation': return `$$\n${block.text}\n$$`
    case 'image': return `[Image omitted: ${escape(block.alt)}]`
    case 'code': {
      const mark = fence(block.text, 3)
      return `${mark}${(block.language ?? '').replace(/[^\w+#-]/g, '')}\n${block.text}\n${mark}`
    }
    case 'list': return block.items.map((item, index) => {
      const marker = block.ordered ? `${index + 1}. ` : '- '
      const lines = item.map(convert).join('\n\n').split('\n')
      return lines.map((line, lineIndex) => `${lineIndex ? ' '.repeat(marker.length) : marker}${line}`).join('\n')
    }).join('\n')
    case 'table': {
      const count = Math.max(block.columns.length, ...block.rows.map((row) => row.length))
      if (!count) return ''
      const row = (cells: string[]) => `| ${Array.from({ length: count }, (_, index) => escape(cells[index] ?? '').replace(/\r?\n/g, ' ')).join(' | ')} |`
      return [block.caption ? `${escape(block.caption)}\n` : '', row(block.columns), row(Array.from({ length: count }, () => '---')), ...block.rows.map(row)].filter(Boolean).join('\n')
    }
  }
}

export function exportMarkdown(job: PrintJob): string {
  function turns(items: PreviewTurn[]) {
    return items.flatMap((turn) => [...(job.settings.roles ? [`### ${turn.role}`] : []), ...turn.blocks.map(convert)])
  }
  const content = job.sections ? job.sections.flatMap((section) => [`## ${escape(section.title)}`, ...turns(section.turns)]) : turns(job.turns)
  return [...(job.settings.title ? [`# ${escape(job.title)}`] : []), ...(job.settings.date ? [job.date] : []), ...content].filter(Boolean).join('\n\n') + '\n'
}
