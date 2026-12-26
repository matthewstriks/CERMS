import { validDesktopPreferences, type DesktopPreferences } from '../shared/desktop-notifications'

const downloads = {
  update: 'Your CERMS update is ready. Open Settings to review it.',
  installer: 'Ollama installer downloaded and verified.',
  model: 'The CERMS Assistant model is ready.',
  report: 'Your report has finished downloading.',
}
type Download = keyof typeof downloads
type Kind = Download | 'messages' | 'rentals' | 'test'
interface Banner {
  show(): void
  close(): void
  once(event: 'click' | 'close' | 'failed' | 'show', listener: () => void): void
}

// All visible text originates here. No names, message content, filenames or URLs.
export function createDesktopNotifications(options: {
  supported(): boolean
  active(): boolean
  create(title: string, body: string): Banner
  focus(): void
}) {
  let preferences: DesktopPreferences | null = null
  let generation = 0
  const open = new Map<Kind, Banner>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let deadlines = new Set<number>()
  const announced = new Set<number>()
  let lastMessage = -Infinity
  let messageTimer: ReturnType<typeof setTimeout> | undefined

  function close(kind: Kind) {
    const old = open.get(kind)
    open.delete(kind)
    try {
      old?.close()
    } catch {
      /* Already dismissed by the OS. */
    }
  }
  function permitted(kind: Kind) {
    return (
      preferences &&
      (kind === 'test' ||
        preferences[kind === 'messages' || kind === 'rentals' ? kind : 'downloads'])
    )
  }
  function display(kind: Kind, title: string, body: string, result?: (ok: boolean) => void) {
    try {
      if (!permitted(kind) || !options.active() || !options.supported()) return result?.(false)
      close(kind)
      const banner = options.create(title, body)
      open.set(kind, banner)
      const forget = () => {
        if (open.get(kind) === banner) open.delete(kind)
      }
      banner.once('click', () => {
        if (open.get(kind) === banner && options.active()) options.focus()
        forget()
      })
      banner.once('close', forget)
      banner.once('failed', () => {
        forget()
        result?.(false)
      })
      if (result) banner.once('show', () => result(true))
      banner.show()
    } catch {
      close(kind)
      result?.(false)
    }
  }
  function schedule() {
    clearTimeout(timer)
    if (!preferences?.rentals) return
    const now = Date.now()
    const lead = preferences.minutes * 60_000
    let next = Infinity
    let due = false
    for (const end of deadlines) {
      if (end <= now || announced.has(end)) continue
      if (end - now > lead) next = Math.min(next, end - lead)
      else {
        announced.add(end)
        due = true
      }
    }
    if (due)
      display(
        'rentals',
        'Rentals ending soon',
        `Check Admissions & rentals for rentals ending within ${preferences.minutes} minutes.`,
      )
    else if (![...announced].some((end) => end > now && end - now <= lead)) close('rentals')
    if (Number.isFinite(next)) timer = setTimeout(schedule, Math.min(next - now, 2_147_483_647))
  }
  function configure(value: unknown) {
    if (value !== null && !validDesktopPreferences(value))
      throw new Error('Invalid notification preferences.')
    preferences = value
    if (!value) {
      generation++
    }
    if (!value?.messages) {
      clearTimeout(messageTimer)
      messageTimer = undefined
      lastMessage = -Infinity
    }
    for (const key of open.keys()) if (!permitted(key)) close(key)
    if (!value?.rentals) {
      deadlines.clear()
      announced.clear()
    }
    schedule()
    return options.supported()
  }
  return {
    configure,
    dismiss() {
      clearTimeout(messageTimer)
      messageTimer = undefined
      for (const key of open.keys()) close(key)
    },
    message(unread: boolean) {
      if (!unread) {
        clearTimeout(messageTimer)
        messageTimer = undefined
        close('messages')
        return
      }
      if (
        !preferences?.messages ||
        !options.active() ||
        messageTimer ||
        Date.now() - lastMessage < 5000
      )
        return
      // Let acknowledgements from the visible conversation catch up first.
      messageTimer = setTimeout(() => {
        messageTimer = undefined
        lastMessage = Date.now()
        display('messages', 'Unread messages', 'Open Messages in CERMS to catch up.')
      }, 1000)
    },
    rentals(times: unknown) {
      if (!preferences?.rentals) return
      if (times !== null && (!Array.isArray(times) || !times.every(Number.isSafeInteger)))
        throw new Error('Invalid rental times.')
      // A reconnect suspends timers but retains the previously delivered reminders.
      deadlines = new Set(times ?? [])
      if (times !== null)
        for (const end of announced) if (!deadlines.has(end)) announced.delete(end)
      if (!deadlines.size) close('rentals')
      schedule()
    },
    // Capture the current session at the start. Late downloads cannot notify the next cashier.
    completion(kind: Download) {
      const owner = generation
      const signedIn = preferences !== null
      let completed = false
      return () => {
        if (!signedIn || completed || owner !== generation) return
        completed = true
        display(kind, 'Download complete', downloads[kind])
      }
    },
    test() {
      return new Promise<boolean>((resolve) => {
        const timeout = setTimeout(() => resolve(false), 5000)
        display('test', 'CERMS 5', 'Desktop notifications are working.', (ok) => {
          clearTimeout(timeout)
          resolve(ok)
        })
      })
    },
  }
}
