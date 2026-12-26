import { assistantAccessFromSnapshot, type AssistantAccess } from '../shared/assistant-access'

/** The workspace's authenticated SDK performs the reads; no tokens cross to the model. */
export function createAssistantAccessReader({
  currentUser,
  read,
  timeoutMs = 10000,
}: {
  currentUser(): { uid: string; business: string } | null
  read(): Promise<unknown>
  timeoutMs?: number
}) {
  return async (signal: AbortSignal): Promise<AssistantAccess> => {
    const user = currentUser()
    if (!user) return { status: 'signed-out' }
    signal.throwIfAborted()
    let timeout: ReturnType<typeof setTimeout> | undefined
    let aborted: (() => void) | undefined
    try {
      const value = await Promise.race([
        Promise.resolve().then(read),
        new Promise<never>((_resolve, reject) => {
          timeout = setTimeout(() => reject(new Error('Permission check timed out.')), timeoutMs)
          aborted = () => reject(new DOMException('Canceled', 'AbortError'))
          signal.addEventListener('abort', aborted, { once: true })
        }),
      ])
      signal.throwIfAborted()
      const current = currentUser()
      if (current?.uid !== user.uid || current?.business !== user.business)
        return { status: 'unavailable' }
      return assistantAccessFromSnapshot(value, user)
    } catch {
      signal.throwIfAborted()
      return { status: 'unavailable' }
    } finally {
      clearTimeout(timeout)
      if (aborted) signal.removeEventListener('abort', aborted)
    }
  }
}
