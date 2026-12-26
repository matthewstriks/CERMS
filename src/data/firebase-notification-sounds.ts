import { practiceService } from './practice-services'
import { withDiagnostic } from '../shared/diagnostics'
import { getFirebaseServices } from './firebase-membership'
import {
  notificationSoundEndpoint,
  validNotificationSoundPreference,
  type NotificationSoundPreference,
} from '../shared/notification-sound-policy'
async function live_saveNotificationSoundPreference(
  uid: string,
  preference: NotificationSoundPreference,
) {
  return withDiagnostic('settings.saveSound', async () => {
    const { auth } = getFirebaseServices()
    if (!validNotificationSoundPreference(preference))
      throw new Error('Choose a volume from 0 to 100.')
    if (auth.currentUser?.uid !== uid) throw new Error('Sign in again to save sound preferences.')
    const response = await fetch(notificationSoundEndpoint, {
      method: 'POST',
      signal: AbortSignal.timeout(20000),
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${await auth.currentUser.getIdToken()}`,
      },
      body: JSON.stringify({ data: preference }),
    })
    const payload = await response.json(),
      saved = payload.result ?? payload.data
    if (
      !response.ok ||
      payload.error ||
      !validNotificationSoundPreference(saved) ||
      saved.enabled !== preference.enabled ||
      saved.volume !== preference.volume
    )
      throw new Error(
        payload.error?.message ||
          'Sound preferences could not be confirmed. Try saving again when connected.',
      )
  })
}

export function saveNotificationSoundPreference(
  ...args: Parameters<typeof live_saveNotificationSoundPreference>
): ReturnType<typeof live_saveNotificationSoundPreference> {
  const practice = practiceService('saveNotificationSoundPreference', args)
  return practice === undefined
    ? live_saveNotificationSoundPreference(...args)
    : (practice as ReturnType<typeof live_saveNotificationSoundPreference>)
}
