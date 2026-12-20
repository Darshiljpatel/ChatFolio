import { useState } from 'react'
import type { Block, Inline } from '../blocks'
import { safeImageUrl, safeLink } from '../blocks'
import { CodeText, MathText } from './stem'

function ConversationImage({ alt, src }: { alt: string; src?: string }) {
  const [failed, setFailed] = useState(false)
  const validSrc = src && (/^data:image\/(?:png|jpeg|webp);base64,/i.test(src) || safeImageUrl(src)) ? src : undefined
  if (!validSrc || failed) return <p className="image-placeholder">Image unavailable. {alt}</p>
  const caption = alt && alt !== 'Conversation image' ? alt : undefined
  return (
    <figure className="conversation-image">
      <img src={validSrc} alt={alt} referrerPolicy="no-referrer" loading="eager" onError={() => setFailed(true)} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  )
}

function InlineContent({ items }: { items: Inline[] }) {
  return items.map((item, index) => {
    if ('text' in item) {
      if (item.kind === 'inline-code') return <code key={index}>{item.text}</code>
      if (item.kind === 'math') return <MathText key={index} source={item.text} />
      return <span key={index}>{item.text}</span>
    }
    const children = <InlineContent items={item.children} />
    if (item.kind === 'strong') return <strong key={index}>{children}</strong>
    if (item.kind === 'emphasis') return <em key={index}>{children}</em>
    const href = 'href' in item ? safeLink(item.href) : undefined
    return href ? <a key={index} href={href} target="_blank" rel="noreferrer noopener">{children}</a> : <span key={index}>{children}</span>
  })
}

export function PreviewBlock({ block }: { block: Block }) {
  switch (block.kind) {
    case 'paragraph': return <p className={block.preserveWhitespace ? 'selected-text' : undefined}>{block.inline ? <InlineContent items={block.inline} /> : block.text}</p>
    case 'heading': {
      const orig = Math.min(6, Math.max(1, block.level ?? 1))
      const level = Math.min(6, orig + 2)
      const Tag = level === 3 ? 'h3' : level === 4 ? 'h4' : level === 5 ? 'h5' : 'h6'
      return <Tag className={`paper-heading paper-h${orig}`}>{block.inline ? <InlineContent items={block.inline} /> : block.text}</Tag>
    }
    case 'equation': return <div className="equation"><MathText source={block.text} display /></div>
    case 'code': return <CodeText text={block.text} language={block.language} />
    case 'image': return <ConversationImage alt={block.alt} src={block.src} />
    case 'quote': return block.title ? (
      <div className="writing-card">
        <div className="writing-card-header">{block.title}</div>
        <div className="writing-card-body">{block.children.map((child, index) => <PreviewBlock key={index} block={child} />)}</div>
      </div>
    ) : <blockquote>{block.children.map((child, index) => <PreviewBlock key={index} block={child} />)}</blockquote>
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul'
      return <Tag>{block.items.map((items, index) => <li key={index}>{items.map((child, childIndex) => <PreviewBlock key={childIndex} block={child} />)}</li>)}</Tag>
    }
    case 'table': return (
      <div className="table-scroll" tabIndex={0} role="region" aria-label={block.caption || 'Conversation table'}>
        <table>
          {block.caption && <caption>{block.caption}</caption>}
          {block.columns.length > 0 && <thead><tr>{block.columns.map((column, index) => <th key={index} scope="col">{column}</th>)}</tr></thead>}
          <tbody>{block.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>{row.map((cell, index) => <td key={index}>{cell}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
    )
  }
}
