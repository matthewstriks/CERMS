import { EventEmitter } from 'node:events'
import { afterEach, expect, it, vi } from 'vitest'
import { createDesktopNotifications } from '../src/main/desktop-notifications'
import { desktopDefaults } from '../src/shared/desktop-notifications'

class Preview extends EventEmitter {
  show = vi.fn(() => {
    this.emit('show')
  })
  close = vi.fn(() => {
    this.emit('close')
  })
}
const all = { ...desktopDefaults, rentals: true, downloads: true, messages: true }
function fixture() {
  vi.useFakeTimers()
  const create = vi.fn((_title: string, _body: string) => new Preview())
  const active = vi.fn(() => true),
    supported = vi.fn(() => true),
    focus = vi.fn()
  const manager = createDesktopNotifications({ create, active, supported, focus })
  return { manager, create, focus, active, supported }
}
afterEach(() => vi.useRealTimers())

it('does not alert without opt-in and rejects arbitrary payloads and malformed lead times', async () => {
  const { manager, create } = fixture()
  expect(await manager.test()).toBe(false)
  manager.configure(desktopDefaults)
  manager.message(true)
  manager.rentals([Date.now() + 1000])
  manager.completion('report')()
  expect(create).not.toHaveBeenCalled()
  expect(await manager.test()).toBe(true)
  expect(() => manager.configure({ ...all, title: 'custom' })).toThrow()
  expect(() => manager.configure({ ...all, minutes: -1 })).toThrow()
  manager.configure(all)
  expect(() => manager.rentals(['private label'])).toThrow()
  expect(create).toHaveBeenCalledTimes(1)
})
it('coalesces bursts, cancels immediate reads and brings the current workspace forward', () => {
  const { manager, create, focus } = fixture()
  manager.configure(all)
  manager.message(true)
  manager.message(false)
  vi.advanceTimersByTime(1500)
  expect(create).not.toHaveBeenCalled()
  manager.message(true)
  manager.message(true)
  vi.advanceTimersByTime(1500)
  manager.message(true)
  vi.advanceTimersByTime(2000)
  expect(create).toHaveBeenCalledOnce()
  const notification = create.mock.results[0]!.value as Preview
  notification.emit('click')
  expect(focus).toHaveBeenCalledOnce()
})
it('schedules the selected lead time, ignores expired visits and handles renewals, reconnects and checkout', () => {
  const { manager, create } = fixture()
  const now = Date.now(),
    minute = 60000
  manager.configure({ ...all, minutes: 10 })
  manager.rentals([now - 1000, now + 11 * minute, now + 11 * minute])
  vi.advanceTimersByTime(minute - 1)
  expect(create).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(create).toHaveBeenCalledExactlyOnceWith(
    'Rentals ending soon',
    expect.stringContaining('10 minutes'),
  )
  manager.rentals(null)
  manager.rentals([now + 11 * minute])
  expect(create).toHaveBeenCalledOnce()
  manager.rentals([now + 15 * minute])
  manager.rentals(null)
  vi.advanceTimersByTime(5 * minute)
  expect(create).toHaveBeenCalledOnce()
  manager.rentals([now + 15 * minute])
  expect(create).toHaveBeenCalledTimes(2)
  manager.rentals([now + 20 * minute])
  manager.rentals([])
  vi.advanceTimersByTime(10 * minute)
  expect(create).toHaveBeenCalledTimes(2)
})
it('ends the session on sign-out, discards pending work and ignores earlier clicks', () => {
  const { manager, create, focus } = fixture()
  manager.configure(all)
  const done = manager.completion('report')
  manager.completion('installer')()
  manager.rentals([Date.now() + 360000])
  manager.message(true)
  manager.configure(null)
  manager.configure(all)
  done()
  vi.advanceTimersByTime(70000)
  expect(create).toHaveBeenCalledOnce()
  const previous = create.mock.results[0]!.value as Preview
  expect(previous.close).toHaveBeenCalledOnce()
  previous.emit('click')
  expect(focus).not.toHaveBeenCalled()
})
it('only notifies once per confirmed download and keeps categories independent', () => {
  const { manager, create } = fixture()
  manager.configure({ ...desktopDefaults, downloads: true })
  for (const kind of ['model', 'update', 'installer', 'report'] as const) {
    const done = manager.completion(kind)
    done()
    done()
  }
  manager.message(true)
  manager.rentals([Date.now() + 1000])
  vi.advanceTimersByTime(1000)
  expect(create).toHaveBeenCalledTimes(4)
})
it('suppresses training and handles failed native delivery without affecting the download', async () => {
  const { manager, create, active, supported } = fixture()
  manager.configure(all)
  active.mockReturnValue(false)
  manager.completion('report')()
  manager.message(true)
  manager.rentals([Date.now() + 2000])
  expect(await manager.test()).toBe(false)
  expect(create).not.toHaveBeenCalled()
  active.mockReturnValue(true)
  supported.mockReturnValue(false)
  expect(await manager.test()).toBe(false)
  supported.mockReturnValue(true)
  create.mockImplementation(() => {
    throw new Error('unsupported')
  })
  expect(await manager.test()).toBe(false)
  expect(() => manager.completion('update')()).not.toThrow()
})
