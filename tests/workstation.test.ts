import { describe, expect, it, vi } from 'vitest'
import { createWorkstation, recoveryRead } from '../src/main/workstation'
import { defaultWorkstationPolicy } from '../src/shared/workstation'

describe('workstation event ordering', () => {
  it('only gates a signed-in user and always checks on resume or unlock', () => {
    const change = vi.fn()
    const monitor = createWorkstation(change)
    monitor.signal('suspend')
    monitor.signal('resume')
    expect(change).not.toHaveBeenCalled()
    monitor.configure(defaultWorkstationPolicy)
    monitor.signal('suspend')
    expect(monitor.blocked()).toBe(true)
    expect(monitor.complete(monitor.state().revision)).toBe(false)
    monitor.signal('resume')
    expect(monitor.state().phase).toBe('checking')
    const revision = monitor.state().revision
    monitor.signal('unlock-screen')
    expect(monitor.complete(revision)).toBe(false)
    expect(monitor.complete(monitor.state().revision)).toBe(true)
    expect(monitor.blocked()).toBe(false)
  })
  it.each([true, false])(
    'waits for both wake and unlock, including reverse delivery (%s)',
    (first) => {
      const monitor = createWorkstation(() => {})
      monitor.configure({ lockOnSleep: true, idleMinutes: 0 })
      monitor.signal('lock-screen')
      monitor.signal('suspend')
      monitor.signal(first ? 'unlock-screen' : 'resume')
      expect(monitor.state().phase).toBe('away')
      monitor.signal(first ? 'resume' : 'unlock-screen')
      expect(monitor.state().phase).toBe('locked')
      expect(() => monitor.configure(defaultWorkstationPolicy)).toThrow()
      monitor.configure(null)
      expect(monitor.blocked()).toBe(false)
      expect(monitor.complete(monitor.state().revision)).toBe(false)
    },
  )
  it('retains manual and idle locks through subsequent sleep even with sleep password disabled', () => {
    const monitor = createWorkstation(() => {})
    expect(() => monitor.configure({ idleMinutes: 1, lockOnSleep: false })).toThrow()
    monitor.configure(defaultWorkstationPolicy)
    monitor.idle(99999)
    expect(monitor.blocked()).toBe(false)
    monitor.lock()
    expect(monitor.state().phase).toBe('locked')
    monitor.complete(monitor.state().revision)
    monitor.configure({ idleMinutes: 5, lockOnSleep: false })
    monitor.idle(299)
    expect(monitor.blocked()).toBe(false)
    monitor.idle(300)
    const before = monitor.state()
    monitor.idle(301)
    expect(before.phase).toBe('locked')
    expect(monitor.state()).toEqual(before)
    monitor.signal('suspend')
    monitor.signal('resume')
    expect(monitor.state().phase).toBe('locked')
    expect(monitor.complete(before.revision)).toBe(false)
  })
  it('tightens the existing desktop request guard during recovery', () => {
    const db = 'https://firestore.googleapis.com/v1/projects/cerms-7af24/databases/cerms/documents'
    expect(recoveryRead(db + ':commit', 'POST')).toBe(false)
    expect(recoveryRead(db + ':runQuery', 'POST')).toBe(true)
    expect(recoveryRead('https://securetoken.googleapis.com/v1/token', 'POST')).toBe(true)
    expect(
      recoveryRead('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword', 'POST'),
    ).toBe(true)
    expect(recoveryRead('https://identitytoolkit.googleapis.com/v1/accounts:update', 'POST')).toBe(
      false,
    )
    expect(
      recoveryRead('https://us-central1-cerms-7af24.cloudfunctions.net/checkout', 'POST'),
    ).toBe(false)
  })
})
