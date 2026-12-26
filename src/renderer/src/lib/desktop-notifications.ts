import { useEffect, useState } from 'react'
import {
  desktopDefaults,
  validDesktopPreferences,
  type DesktopPreferences,
} from '../../../shared/desktop-notifications'

export function useDesktopNotifications(uid?: string, club?: string) {
  const key = uid && club ? 'cerms.desktop-notifications.' + uid : ''
  const [preference, setPreference] = useState(desktopDefaults)
  const [supported, setSupported] = useState<boolean>()
  useEffect(() => {
    if (!key) return
    let active = true
    let saved = desktopDefaults
    try {
      const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
      if (validDesktopPreferences(value)) saved = value
    } catch {
      /* All categories stay off if local settings are unreadable. */
    }
    setPreference(saved)
    setSupported(undefined)
    void window.desktop.configureNotifications(saved).then(
      (ok) => {
        if (active) setSupported(ok)
      },
      () => {
        if (active) setSupported(false)
      },
    )
    return () => {
      active = false
      void window.desktop.configureNotifications(null).catch(() => {})
    }
  }, [key, club])
  return {
    preference,
    supported,
    async save(value: DesktopPreferences) {
      if (!key || !supported || !validDesktopPreferences(value)) throw Error('Unavailable')
      localStorage.setItem(key, JSON.stringify(value))
      try {
        await window.desktop.configureNotifications(value)
        setPreference(value)
      } catch (error) {
        localStorage.setItem(key, JSON.stringify(preference))
        throw error
      }
    },
  }
}
export type NotificationSettings = ReturnType<typeof useDesktopNotifications>
