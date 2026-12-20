import { useMemo } from 'react'
import katex from 'katex'
import Prism from 'prismjs'
import 'prismjs/components/prism-c'
import 'prismjs/components/prism-cpp'
import 'prismjs/components/prism-python'
import 'prismjs/components/prism-sql'
import 'katex/dist/katex.min.css'

Prism.manual = true

export function MathText({ source, display = false }: { source: string; display?: boolean }) {
  const html = useMemo(() => {
    if (source.length > (display ? 160 : 100) || /\\(?:includegraphics|href|url|html[a-z]+)/i.test(source)) return undefined
    try {
      return katex.renderToString(source, { displayMode: display, output: 'html', trust: false,
        maxExpand: 120, maxSize: 10, throwOnError: true, strict: 'ignore' })
    } catch { return undefined }
  }, [source, display])

  if (!html) return <code className={display ? 'math-fallback math-display' : 'math-fallback'}>{source}</code>
  // KaTeX produces this HTML with trust disabled. Source-page HTML never reaches this renderer.
  return <span className={display ? 'math-display' : undefined} role="math" aria-label={source} dangerouslySetInnerHTML={{ __html: html }} />
}

function Tokens({ content }: { content: string | Prism.Token | Array<string | Prism.Token> }) {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) return content.map((token, index) => <Tokens key={index} content={token} />)
  return <span className={`syntax-${content.type}`}><Tokens content={content.content} /></span>
}

export function CodeText({ text, language }: { text: string; language?: string }) {
  const key = ({ js: 'javascript', py: 'python', 'c++': 'cpp', html: 'markup' } as Record<string, string>)[language ?? ''] ?? language
  const grammar = key && Object.hasOwn(Prism.languages, key) ? Prism.languages[key] : undefined
  const tokens = useMemo(() => {
    if (!grammar || text.length > 50_000) return text
    try { return Prism.tokenize(text, grammar) } catch { return text }
  }, [text, grammar])

  return <pre><code><Tokens content={tokens} /></code></pre>
}
