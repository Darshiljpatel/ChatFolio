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
