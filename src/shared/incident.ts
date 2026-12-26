export const incidentReasons = [
  'crashed',
  'killed',
  'oom',
  'abnormal-exit',
  'launch-failed',
  'integrity-failure',
  'memory-pressure-eviction',
  'unresponsive',
  'view-failed',
  'unexpected-exit',
  'unknown',
] as const
export const incidentWindows = [
  'workspace',
  'assistant',
  'support',
  'about',
  'training',
  'desktop',
  'other',
] as const
export type Incident = {
  id: string
  at: number
  version: string
  electron: string
  platform: string
  arch: string
  window: (typeof incidentWindows)[number]
  reason: (typeof incidentReasons)[number]
  exitCode: number | null
  seconds: number
}
export function validIncident(value: unknown): value is Incident {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const d = value as Incident
  return (
    Object.keys(d).sort().join(',') ===
      'arch,at,electron,exitCode,id,platform,reason,seconds,version,window' &&
    typeof d.id === 'string' &&
    /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(d.id) &&
    Number.isSafeInteger(d.at) &&
    d.at > 0 &&
    d.at < 8640000000000000 &&
    [d.version, d.electron].every(
      (v) => typeof v === 'string' && /^\d{1,5}\.\d{1,5}\.\d{1,5}(-[a-z]+\.\d{1,6})?$/.test(v),
    ) &&
    ['darwin', 'win32', 'linux'].includes(d.platform) &&
    ['arm64', 'x64', 'ia32', 'arm'].includes(d.arch) &&
    incidentWindows.includes(d.window) &&
    incidentReasons.includes(d.reason) &&
    (d.exitCode === null || Number.isSafeInteger(d.exitCode)) &&
    Number.isSafeInteger(d.seconds) &&
    d.seconds >= 0
  )
}
