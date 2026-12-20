import { AlignmentType, Document, ExternalHyperlink, HeadingLevel, LevelFormat, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx'
import { safeLink } from '../blocks'
import type { Block, Inline } from '../blocks'
import type { PrintJob } from './print'
import type { PreviewTurn } from './workspace-view'

type DocumentChild = Paragraph | Table
type Emphasis = { bold?: boolean; italics?: boolean }
const headings = [HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6]

function lineRuns(text: string, options?: Emphasis & { font?: string }): TextRun[] {
  return text.split('\n').map((line, index) => new TextRun({ text: line, break: index ? 1 : undefined, ...options }))
}

function inlineDocx(items: Inline[], emphasis: Emphasis = {}): (TextRun | ExternalHyperlink)[] {
  return items.flatMap((item): (TextRun | ExternalHyperlink)[] => {
    if ('text' in item) return lineRuns(item.kind === 'math' ? `TeX: ${item.text}` : item.text,
      { ...emphasis, font: item.kind === 'text' ? undefined : 'Consolas' })
    if (item.kind === 'strong') return inlineDocx(item.children, { ...emphasis, bold: true })
    if (item.kind === 'emphasis') return inlineDocx(item.children, { ...emphasis, italics: true })
    const children = inlineDocx(item.children, emphasis)
    const href = 'href' in item ? safeLink(item.href) : undefined
    return href ? [new ExternalHyperlink({ link: href, children: children.filter((child): child is TextRun => child instanceof TextRun) })] : children
  })
}

export function exportDocx(job: PrintJob): Promise<Blob> {
  let listInstance = 0
  function blockChildren(block: Block, depth = 0): DocumentChild[] {
    switch (block.kind) {
      case 'paragraph': case 'heading': return [new Paragraph({
        heading: block.kind === 'heading' ? headings[Math.min(4, (block.level ?? 1) - 1)] : undefined,
        children: block.inline ? inlineDocx(block.inline) : lineRuns(block.text),
      })]
      case 'code': return [new Paragraph({ children: lineRuns(block.text, { font: 'Consolas' }) })]
      case 'equation': return [new Paragraph({ children: lineRuns(`TeX: ${block.text}`, { font: 'Consolas' }) })]
      case 'image': return [new Paragraph({ text: `[Image omitted: ${block.alt}]` })]
      case 'quote': return [new Paragraph({ text: block.title ?? 'Quote', heading: block.title ? HeadingLevel.HEADING_4 : undefined, style: block.title ? undefined : 'Quote' }), ...block.children.flatMap((child) => blockChildren(child, depth))]
      case 'table': {
        const count = Math.max(block.columns.length, ...block.rows.map((row) => row.length))
        if (!count) return []
        function row(cells: string[], header: boolean) {
          return new TableRow({ tableHeader: header, children: Array.from({ length: count }, (_, index) =>
            new TableCell({ children: [new Paragraph({ children: lineRuns(cells[index] ?? '', { bold: header }) })] })) })
        }
        const rows = [...(block.columns.length ? [row(block.columns, true)] : []), ...block.rows.map((cells) => row(cells, false))]
        return [...(block.caption ? [new Paragraph({ text: block.caption, keepNext: true })] : []), new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } })]
      }
      case 'list': {
        const instance = ++listInstance
        const level = Math.min(8, depth)
        return block.items.flatMap((item) => {
          const first = item[0]
          const body = first?.kind === 'paragraph' ? (first.inline ? inlineDocx(first.inline) : lineRuns(first.text)) : [new TextRun('')]
          const marker = block.ordered ? { numbering: { reference: 'ordered', level, instance } } : { bullet: { level } }
          return [new Paragraph({ children: body, ...marker }), ...item.slice(first?.kind === 'paragraph' ? 1 : 0).flatMap((child) => blockChildren(child, depth + 1))]
        })
      }
    }
  }

  function turns(items: PreviewTurn[]) {
    return items.flatMap((turn) => [
      ...(job.settings.roles ? [new Paragraph({ text: turn.role, heading: HeadingLevel.HEADING_3 })] : []),
      ...turn.blocks.flatMap((block) => blockChildren(block)),
    ])
  }

  const content = job.sections ? job.sections.flatMap((section) => [
    new Paragraph({ text: section.title, heading: HeadingLevel.HEADING_1 }), ...turns(section.turns),
  ]) : turns(job.turns)
  const document = new Document({ creator: 'AI2PDF', title: job.title,
    styles: { default: { document: { run: { font: 'Times New Roman', size: 24 }, paragraph: { spacing: { after: 120, line: 264 } } },
      title: { run: { color: '000000', size: 36, font: 'Times New Roman' } } } },
    numbering: { config: [{ reference: 'ordered', levels: Array.from({ length: 9 }, (_, level) => ({ level,
      format: LevelFormat.DECIMAL, text: `%${level + 1}.`, alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: (level + 1) * 360, hanging: 180 } } },
    })) }] },
    sections: [{ children: [...(job.settings.title ? [new Paragraph({ text: job.title, heading: HeadingLevel.TITLE })] : []),
      ...(job.settings.date ? [new Paragraph(job.date)] : []), ...content] }],
  })
  return Packer.toBlob(document)
}
