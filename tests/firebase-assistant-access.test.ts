import { beforeEach, expect, it, vi } from 'vitest'
const mock = vi.hoisted(() => ({
  getDoc: vi.fn(),
  user: { uid: 'staff' } as { uid: string } | null,
  permissions: vi.fn(),
}))
vi.mock('firebase/firestore/lite', () => ({
  doc: (_db: unknown, ...parts: string[]) => parts.join('/'),
  getDoc: mock.getDoc,
}))
vi.mock('../src/data/firebase-membership', () => ({
  getFirebaseServices: () => ({
    auth: {
      get currentUser() {
        return mock.user
      },
    },
    db: {},
  }),
}))
vi.mock('../src/data/firebase-staff-permissions', () => ({
  readStaffPermissions: mock.permissions,
}))
import { readAssistantAccessSnapshot } from '../src/data/firebase-assistant-access'
import { defaultStaffPermissions } from '../src/domain/staff-permissions'
beforeEach(() => {
  mock.user = { uid: 'staff' }
  mock.getDoc
    .mockReset()
    .mockResolvedValue({
      exists: () => true,
      data: () => ({ access: 'dev', name: 'Private profile', email: 'private@example.test' }),
    })
  mock.permissions.mockReset().mockResolvedValue({ ...defaultStaffPermissions })
})
it('reads only the actual signed-in profile/current-business permissions and returns no profile content', async () => {
  expect(await readAssistantAccessSnapshot()).toEqual({
    uid: 'staff',
    business: 'dev',
    permissions: defaultStaffPermissions,
  })
  expect(mock.getDoc.mock.calls.map(([path]) => path)).toEqual(['users/staff', 'users/staff'])
  expect(mock.permissions).toHaveBeenCalledWith('staff', 'dev')
  mock.permissions.mockResolvedValueOnce({ ...defaultStaffPermissions, processSales: true })
  expect((await readAssistantAccessSnapshot())?.permissions.processSales).toBe(true)
})
it('fails closed on deleted/changed access, permission errors and account transitions; signed-out has no reads', async () => {
  mock.user = null
  expect(await readAssistantAccessSnapshot()).toBeNull()
  expect(mock.getDoc).not.toHaveBeenCalled()
  mock.user = { uid: 'staff' }
  mock.getDoc.mockResolvedValueOnce({ exists: () => false, data: () => undefined })
  await expect(readAssistantAccessSnapshot()).rejects.toThrow('could not be verified')
  mock.permissions.mockRejectedValueOnce(new Error('denied'))
  await expect(readAssistantAccessSnapshot()).rejects.toThrow('denied')
  mock.getDoc
    .mockResolvedValueOnce({ exists: () => true, data: () => ({ access: 'dev' }) })
    .mockResolvedValueOnce({ exists: () => true, data: () => ({ access: 'other' }) })
  await expect(readAssistantAccessSnapshot()).rejects.toThrow('session or business changed')
  mock.permissions.mockImplementationOnce(async () => {
    mock.user = { uid: 'other' }
    return defaultStaffPermissions
  })
  await expect(readAssistantAccessSnapshot()).rejects.toThrow('session or business changed')
})
