import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import App from '../App'
import { MembershipSessionContext, type MembershipSession } from '../lib/membership-session'
import { NotificationSoundProvider } from '../lib/notification-sounds'
import { openPracticeDatabase } from '../../../data/practice-database'
import { PracticeWorkspace } from '../../../data/practice-workspace'
import { courseTabs, practiceComplete, type TrainingTrack } from '../../../domain/practice-training'
import { installPracticeDesktop } from './practice-desktop'
import TrainingGuide from './TrainingGuide'

function Workspace({ workspace }: { workspace: PracticeWorkspace }) {
  const state = useSyncExternalStore(
    (fn) => workspace.db.subscribe(fn),
    () => workspace.db.state,
  )
  const [theme, setTheme] = useState<'light' | 'dark'>('light'),
    [epoch, setEpoch] = useState(0),
    [guide, setGuide] = useState(true),
    [recorded, setRecorded] = useState(false),
    [error, setError] = useState(''),
    [resetting, setResetting] = useState(false)
  const complete = practiceComplete(state)
  const session: MembershipSession = useMemo(
    () => ({
      reader: workspace.reader,
      theme,
      savingTheme: false,
      themeError: '',
      switching: false,
      sessionError: '',
      toggleTheme: async () => setTheme((t) => (t === 'light' ? 'dark' : 'light')),
      switchSystem: async () => {
        throw Error('System switching is unavailable in practice.')
      },
      connect: async () => {
        throw Error('Practice uses sample accounts.')
      },
      disconnect: async () => window.close(),
      refreshProfile: async () => {},
    }),
    [workspace, theme],
  )
  const practice = useMemo(
    () => ({
      tabs: courseTabs(state.track),
      onNavigate: (tab: string) => {
        if (!workspace.db.state.visited.includes(tab))
          void workspace.db
            .mark('visit', tab)
            .catch(() => setError('This lesson visit could not be saved.'))
      },
    }),
    [workspace],
  )
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  useEffect(() => {
    const saved = () => setRecorded(true)
    window.addEventListener('cerms:training-recorded', saved)
    return () => window.removeEventListener('cerms:training-recorded', saved)
  }, [])
  useEffect(() => {
    if (complete) console.info('cerms.training.completion.request')
  }, [complete])
  async function reset() {
    if (!window.confirm('Reset practice data, lessons, exercises and the unsaved practice order?'))
      return
    setResetting(true)
    try {
      await workspace.db.reset()
      localStorage.clear()
      workspace.dispose()
      setEpoch((n) => n + 1)
      location.hash = 'overview'
      setError('')
    } catch {
      setError('The practice database could not be reset. Please try again.')
    } finally {
      setResetting(false)
    }
  }
  return (
    <MembershipSessionContext.Provider value={session}>
      <NotificationSoundProvider>
        <div className="training-app">
          <header className="training-banner">
            <div>
              <strong>
                {state.track === 'management' ? 'MANAGER / OWNER TRAINING' : 'EMPLOYEE TRAINING'}
              </strong>
              <span>Practice database · invented details only · live screens</span>
            </div>
            <div className="training-actions">
              <button onClick={() => setGuide((v) => !v)}>
                {guide ? 'Hide guide' : 'Show guide'}
              </button>
              <button disabled={resetting} onClick={() => void reset()}>
                Reset practice
              </button>
              <button disabled={complete && !recorded} onClick={() => window.close()}>
                {complete && !recorded ? 'Saving completion…' : 'Return to live'}
              </button>
            </div>
          </header>
          {error && (
            <p className="training-error" role="alert">
              {error}
            </p>
          )}
          <div className="training-live">
            <App key={epoch} practice={practice} />
          </div>
          {guide && (
            <TrainingGuide state={state} database={workspace.db} close={() => setGuide(false)} />
          )}
        </div>
      </NotificationSoundProvider>
    </MembershipSessionContext.Provider>
  )
}
export default function TrainingApp() {
  const [workspace, setWorkspace] = useState<PracticeWorkspace | null>(null),
    [error, setError] = useState('')
  useEffect(() => {
    let active = true,
      close: undefined | (() => void)
    const track: TrainingTrack =
      new URLSearchParams(location.search).get('track') === 'management' ? 'management' : 'employee'
    void openPracticeDatabase(track)
      .then((opened) => {
        if (!active) {
          opened.close()
          return
        }
        close = opened.close
        const workspace = new PracticeWorkspace(opened.database)
        workspace.install()
        installPracticeDesktop(workspace)
        location.hash = 'overview'
        setWorkspace(workspace)
      })
      .catch(() =>
        setError('The isolated practice workspace could not start. Close it and try again.'),
      )
    return () => {
      active = false
      close?.()
    }
  }, [])
  return workspace ? (
    <Workspace workspace={workspace} />
  ) : (
    <main className="empty">
      <h1>Preparing staff training</h1>
      <p role={error ? 'alert' : 'status'}>{error || 'Opening local sample records…'}</p>
      <button onClick={() => window.close()}>Return to live</button>
    </main>
  )
}
