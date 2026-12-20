export const ignoredContent = 'nav, button, form, script, style, template, [hidden], [inert], [aria-hidden="true"], [role="toolbar"], [role="button"], [contenteditable="true"]'

export function isDisplayed(element: Element): boolean {
  const view = element.ownerDocument.defaultView
  for (let ancestor: Element | null = element; ancestor; ancestor = ancestor.parentElement) {
    if (ancestor.matches(ignoredContent)) return false
    const style = view?.getComputedStyle(ancestor)
    if (style?.display === 'none' || style?.visibility === 'hidden' || style?.visibility === 'collapse') return false
  }
  return true
}

export function readVisibleText(element: Element): string {
  const clone = element.cloneNode(true) as Element
  clone.querySelectorAll(ignoredContent).forEach((child) => child.remove())
  clone.querySelectorAll('br').forEach((lineBreak) => lineBreak.replaceWith('\n'))
  clone.querySelectorAll('p, li, pre, blockquote, tr, h1, h2, h3, h4, h5, h6').forEach((block) => block.after('\n'))
  return (clone.textContent ?? '').trim()
}
