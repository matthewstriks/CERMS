/** Training has its own session and can load bundled UI assets only. No business network. */
export function allowTrainingRequest(url: string, resourceType: string, devUrl?: string): boolean {
  if (!['mainFrame', 'script', 'stylesheet', 'image', 'font', 'other'].includes(resourceType))
    return false
  try {
    const parsed = new URL(url)
    if (parsed.protocol === 'blob:' && resourceType === 'image')
      return (
        parsed.pathname.startsWith('cerms://app/') ||
        (!!devUrl && parsed.pathname.startsWith(`${new URL(devUrl).origin}/`))
      )
    const local = parsed.protocol === 'cerms:' && parsed.host === 'app'
    const development =
      !!devUrl &&
      parsed.origin === new URL(devUrl).origin &&
      ['127.0.0.1', 'localhost'].includes(parsed.hostname)
    if (!local && !development) return false
    if (resourceType === 'mainFrame') return parsed.pathname === '/training.html'
    return (
      parsed.pathname !== '/index.html' &&
      parsed.pathname !== '/assistant.html' &&
      parsed.pathname !== '/bug-report.html'
    )
  } catch {
    return false
  }
}
