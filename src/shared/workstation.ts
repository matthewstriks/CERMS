export const idleChoices = [0, 5, 10, 15, 30, 60] as const
export interface WorkstationPolicy {
  lockOnSleep: boolean
  idleMinutes: (typeof idleChoices)[number]
}
export const defaultWorkstationPolicy: WorkstationPolicy = { lockOnSleep: false, idleMinutes: 0 }
export interface WorkstationState {
  revision: number
  phase: 'ready' | 'away' | 'locked' | 'checking'
}
export function validWorkstationPolicy(value: unknown): value is WorkstationPolicy {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const p = value as WorkstationPolicy
  return (
    Object.keys(value).length === 2 &&
    typeof p.lockOnSleep === 'boolean' &&
    idleChoices.includes(p.idleMinutes)
  )
}
