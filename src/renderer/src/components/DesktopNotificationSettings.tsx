import { useEffect, useState } from 'react'
import { Bell, Clock3, Download, MessageSquare } from 'lucide-react'
import { rentalLeadTimes, type DesktopPreferences } from '../../../shared/desktop-notifications'
import type { NotificationSettings } from '../lib/desktop-notifications'
import './DesktopNotificationSettings.css'

const categories = [
  {
    key: 'messages',
    label: 'Unread messages',
    detail: 'New incoming staff messages',
    Icon: MessageSquare,
  },
  {
    key: 'rentals',
    label: 'Expiring rentals',
    detail: 'Remind me before a rental ends',
    Icon: Clock3,
  },
  {
    key: 'downloads',
    label: 'Completed downloads',
    detail: 'Reports, app updates and Assistant downloads',
    Icon: Download,
  },
] as const

export default function DesktopNotificationSettings({
  preference,
  supported,
  save,
}: NotificationSettings) {
  const [draft, setDraft] = useState(preference)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  useEffect(() => setDraft(preference), [preference])
  function edit(patch: Partial<DesktopPreferences>) {
    setDraft({ ...draft, ...patch })
    setFeedback('')
    setError('')
  }
  async function run(test: boolean) {
    setBusy(true)
    setFeedback('')
    setError('')
    try {
      if (test) {
        if (!(await window.desktop.testNotification())) throw Error()
        setFeedback(
          'Test notification sent. If it didn’t appear, check your computer’s notification settings.',
        )
      } else {
        await save(draft)
        setFeedback('Desktop notifications saved.')
      }
    } catch {
      setError(
        test
          ? 'The test could not be confirmed. Allow notifications for CERMS in your system settings.'
          : 'Could not save desktop notifications on this computer.',
      )
    } finally {
      setBusy(false)
    }
  }
  const dirty =
    draft.minutes !== preference.minutes ||
    categories.some(({ key }) => draft[key] !== preference[key])
  return (
    <section
      className="panel settings-card desktop-notifications"
      aria-label="Desktop notifications"
    >
      <h2>
        <Bell size={18} aria-hidden="true" />
        Desktop notifications
      </h2>
      <p>
        For your account on this computer while CERMS is open. Alerts hide names, message text and
        file names. Sounds are set separately.
      </p>
      <fieldset disabled={!supported || busy}>
        {categories.map(({ key, label, detail, Icon }) => (
          <div className="desktop-notification-row" key={key}>
            <label>
              <Icon size={17} aria-hidden="true" />
              <span>
                <strong>{label}</strong>
                <small>{detail}</small>
              </span>
              <input
                type="checkbox"
                role="switch"
                aria-label={label}
                checked={draft[key]}
                onChange={(e) => edit({ [key]: e.target.checked })}
              />
            </label>
            {key === 'rentals' && draft.rentals && (
              <label className="desktop-notification-time">
                Notify me
                <select
                  value={draft.minutes}
                  onChange={(e) =>
                    edit({ minutes: Number(e.target.value) as DesktopPreferences['minutes'] })
                  }
                >
                  {rentalLeadTimes.map((time) => (
                    <option key={time} value={time}>
                      {time} minutes before
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        ))}
        <div className="sound-actions">
          <button className="primary" disabled={!dirty} onClick={() => void run(false)}>
            Save notifications
          </button>
          <button onClick={() => void run(true)}>Test notification</button>
        </div>
      </fieldset>
      {supported === false && (
        <p role="alert">Desktop notifications are unavailable on this computer.</p>
      )}
      {feedback && <p role="status">{feedback}</p>}
      {error && (
        <p role="alert" className="inline-error">
          {error}
        </p>
      )}
    </section>
  )
}
