// Direct downloads require an exposed download anchor to one of these exact HTTPS hosts.
const destinations: Record<string, readonly string[]> = { 'chatgpt.com': ['files.oaiusercontent.com'] }

export function directDownloadUrl(sourceHost: string, raw: string): string | undefined {
  if (raw.length > 8192 || !Object.hasOwn(destinations, sourceHost)) return
  try {
    const url = new URL(raw)
    if (url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      destinations[sourceHost]?.includes(url.hostname)) return url.href
  } catch { return undefined }
}
