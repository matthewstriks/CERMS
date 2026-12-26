import {
  defaultWorkstationPolicy,
  validWorkstationPolicy,
  type WorkstationPolicy,
} from '../../../shared/workstation'

export const workstationKey = (uid: string) => 'cerms.workstation.' + uid

export function readWorkstationPolicy(uid: string): WorkstationPolicy {
  // A corrupt setting must not silently turn off password protection.
  try {
    const saved = localStorage.getItem(workstationKey(uid))
    if (saved === null) return defaultWorkstationPolicy
    const value = JSON.parse(saved)
    if (validWorkstationPolicy(value)) return value
  } catch {
    // Staff can replace invalid settings from the workspace.
  }
  return { lockOnSleep: true, idleMinutes: 5 }
}
