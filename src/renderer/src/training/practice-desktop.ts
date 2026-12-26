import type { DesktopApi } from '../../../shared/desktop'
import type { PracticeWorkspace } from '../../../data/practice-workspace'

/** Renderer-only simulation: no preload, IPC, file system, network or native API. */
export function installPracticeDesktop(workspace: PracticeWorkspace) {
  if (window.desktop) throw Error('Practice must run in its isolated window.')
  const update = {
    phase: 'disabled',
    currentVersion: 'Practice',
    message: 'Updates run outside the practice workspace.',
    manual: false,
  }
  const info = {
    version: 'Practice',
    electron: 'Practice',
    platform: navigator.userAgent.includes('Windows') ? 'win32' : 'darwin',
    packaged: false,
  }
  const methods: Record<string, any> = {
    getAppInfo: async () => info,
    getAboutInfo: async () => ({ ...info, author: 'Practice workspace' }),
    getUpdateState: async () => update,
    checkForUpdates: async () => update,
    setNewMemberAvailable: async () => {},
    setNewOrderAvailable: async () => {},
    setWindowMode: async () => {},
    recordDiagnostic: () => {},
    setAssistantUser: async () => {},
    getAiSupportState: async () => ({
      runtime: 'unsupported',
      modelReady: false,
      busy: null,
      message: 'Use the offline training guide.',
      turns: [],
    }),
    receiptPrinters: async () => [
      { name: 'practice-preview', displayName: 'Practice receipt preview' },
    ],
    printReceipt: async (request: any) => {
      await workspace.db.change((s) => {
        s.documents[`training/print/${crypto.randomUUID()}`] = {
          text: request.text,
          simulated: true,
        }
      })
    },
    openMemberFile: async () => {
      throw Error(
        'Practice attachments stay in the local workspace; external browsers are disabled.',
      )
    },
    openAbout: async () => {},
  }
  const api = new Proxy(methods, {
    get(target, name: string) {
      if (name in target) return target[name]
      if (name.startsWith('on')) return () => () => {}
      return async () => {
        throw Error('This device/account action runs outside the practice workspace.')
      }
    },
  }) as DesktopApi
  Object.defineProperty(window, 'desktop', { value: api, configurable: false })
  Object.defineProperty(window, '__cermsTrainingProof', {
    value: () => workspace.db.state,
    configurable: false,
  })
}
