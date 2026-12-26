export const rentalLeadTimes = [5, 10, 15, 30] as const
export interface DesktopPreferences {
  messages: boolean
  rentals: boolean
  downloads: boolean
  minutes: (typeof rentalLeadTimes)[number]
}

export const desktopDefaults: DesktopPreferences = {
  messages: false,
  rentals: false,
  downloads: false,
  minutes: 5,
}

export function validDesktopPreferences(value: unknown): value is DesktopPreferences {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const p = value as DesktopPreferences
  return (
    Object.keys(p).length === 4 &&
    typeof p.messages === 'boolean' &&
    typeof p.rentals === 'boolean' &&
    typeof p.downloads === 'boolean' &&
    rentalLeadTimes.includes(p.minutes)
  )
}
