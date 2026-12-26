import {
  validWorkstationPolicy,
  type WorkstationPolicy,
  type WorkstationState,
} from '../shared/workstation'

// Sleep and screen lock can overlap. Both must have ended before revalidation.
export function createWorkstation(changed: (state: WorkstationState) => void) {
  let policy: WorkstationPolicy | null = null
  let sleeping = false,
    screenLocked = false,
    requirePassword = false
  let state: WorkstationState = { revision: 0, phase: 'ready' }

  function publish(phase: WorkstationState['phase']) {
    state = { revision: state.revision + 1, phase }
    changed({ ...state })
  }
  function signal(event: 'suspend' | 'resume' | 'lock-screen' | 'unlock-screen') {
    if (!policy) return
    if (event === 'suspend' || event === 'resume') sleeping = event === 'suspend'
    else screenLocked = event === 'lock-screen'
    requirePassword ||= policy.lockOnSleep
    publish(sleeping || screenLocked ? 'away' : requirePassword ? 'locked' : 'checking')
  }
  function lock() {
    if (!policy || state.phase !== 'ready') return
    requirePassword = true
    publish('locked')
  }
  return {
    state: () => ({ ...state }),
    watchesIdle: () => !!policy?.idleMinutes && state.phase === 'ready',
    blocked: () => state.phase !== 'ready',
    signal,
    lock,
    configure(value: unknown) {
      if (value === null) {
        policy = null
        sleeping = screenLocked = requirePassword = false
        if (state.phase !== 'ready') publish('ready')
      } else {
        if (!validWorkstationPolicy(value) || state.phase !== 'ready')
          throw Error('Cannot change workstation settings.')
        policy = { ...value }
      }
    },
    idle(seconds: number) {
      if (policy?.idleMinutes && seconds >= policy.idleMinutes * 60) lock()
    },
    complete(revision: number) {
      if (revision !== state.revision || (state.phase !== 'checking' && state.phase !== 'locked'))
        return false
      requirePassword = false
      publish('ready')
      return true
    },
  }
}

// This only narrows the normal allowlist while paused. Existing session checks
// still apply to every request, including token renewal and password verification.
export function recoveryRead(raw: string, method: string) {
  if (method === 'OPTIONS') return true
  const url = new URL(raw)
  if (url.hostname === 'firestore.googleapis.com')
    return !url.pathname.endsWith(':commit') && !url.pathname.includes('/Write/')
  if (url.hostname === 'securetoken.googleapis.com') return url.pathname === '/v1/token'
  return (
    url.hostname === 'identitytoolkit.googleapis.com' &&
    ['/v1/accounts:signInWithPassword', '/v1/accounts:lookup'].includes(url.pathname)
  )
}
