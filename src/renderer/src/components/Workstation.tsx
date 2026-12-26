import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { LockKeyhole, LoaderCircle } from 'lucide-react'
import {
  idleChoices,
  type WorkstationPolicy,
  type WorkstationState,
} from '../../../shared/workstation'
import { useMembershipSession } from '../lib/membership-session'
import { readWorkstationPolicy, workstationKey } from '../lib/workstation-policy'
import BrandLogo from './BrandLogo'
import './Workstation.css'

const Revision = createContext(0)
export const useWorkstationRevision = () => useContext(Revision)

export function WorkstationBoundary({ children }: { children: ReactNode }) {
  const { reader } = useMembershipSession()
  const [hold, setHold] = useState<WorkstationState | null>(null)
  const [revision, setRevision] = useState(0)
  const latest = useRef(0)
  const uid = reader?.uid
  useLayoutEffect(
    () =>
      window.desktop.onWorkstationChange((state) => {
        if (state.revision <= latest.current) return
        latest.current = state.revision
        setHold(state)
      }),
    [],
  )
  useLayoutEffect(() => {
    if (!uid) setHold(null)
  }, [uid])
  const blocked = !!reader && !!hold
  return (
    <Revision.Provider value={revision}>
      <div className="workstation-content" inert={blocked} hidden={blocked}>
        {children}
      </div>
      {reader && hold && (
        <WorkstationGate
          key={hold.revision}
          state={hold}
          current={() => latest.current === hold.revision}
          release={() => {
            if (latest.current !== hold.revision) return
            setRevision(hold.revision)
            setHold(null)
          }}
        />
      )}
    </Revision.Provider>
  )
}

function WorkstationGate({
  state,
  current,
  release,
}: {
  state: WorkstationState
  current(): boolean
  release(): void
}) {
  const { reader, switching, resumeSession, disconnect } = useMembershipSession()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const pending = useRef<AbortController | null>(null)
  const locked = state.phase === 'locked'
  const away = state.phase === 'away'
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    window.desktop.workstationCovered(state.revision)
    return () => {
      node.close()
    }
  }, [state.revision])
  // A profile update or business switch already underway may finish while paused.
  // Discard its predecessor's checks before the new reader can be unlocked.
  useLayoutEffect(() => {
    setBusy(false)
    return () => {
      pending.current?.abort()
      pending.current = null
    }
  }, [reader, switching])
  async function verify(password?: string) {
    if (away || switching || pending.current || !reader || !resumeSession || (locked && !password))
      return
    const controller = new AbortController()
    pending.current = controller
    const valid = () => pending.current === controller && current() && !controller.signal.aborted
    setBusy(true)
    setError('')
    const timer = setTimeout(() => {
      if (!valid()) return
      controller.abort()
      pending.current = null
      setBusy(false)
      setError('The connection timed out. Check your network and try again.')
    }, 20000)
    try {
      const { refreshWorkstation } = await import('../../../data/workstation-refresh')
      if (!valid()) return
      const status = window.desktop.getServiceStatus().catch(() => null)
      const { next, times } = await refreshWorkstation(reader, password, controller.signal)
      let installed = false
      try {
        const connection = await status
        if (!connection || !valid()) throw Error('Connection not verified')
        clearTimeout(timer)
        if (!(await window.desktop.completeWorkstationCheck(state.revision, times)) || !valid())
          return
        installed = resumeSession(reader, next)
        if (!installed) throw Error('Session changed')
        release()
      } finally {
        if (!installed) next.close()
      }
    } catch (failure) {
      if (!valid()) return
      const code = (failure as { code?: string })?.code
      setError(
        code === 'auth/invalid-credential' ||
          code === 'auth/wrong-password' ||
          code === 'auth/invalid-login-credentials'
          ? 'Password not accepted. Try again or sign out.'
          : 'Could not verify your connection, access and rentals. Try again or sign out to change accounts.',
      )
    } finally {
      clearTimeout(timer)
      if (valid()) {
        pending.current = null
        setBusy(false)
      }
    }
  }
  useEffect(() => {
    if (state.phase === 'checking') void verify()
  }, [state.revision, reader, switching])
  return (
    <dialog
      ref={dialog}
      className="workstation-cover"
      aria-labelledby="workstation-heading"
      onCancel={(e) => e.preventDefault()}
    >
      <div className="workstation-brand">
        <BrandLogo className="workstation-logo" />
        CERMS 5
      </div>
      <h1 id="workstation-heading">
        {away
          ? 'Workspace paused'
          : busy
            ? 'Refreshing workspace'
            : locked
              ? 'CERMS is locked'
              : 'Refresh required'}
      </h1>
      {away || switching ? (
        <p>{away ? 'Waiting for the workstation to unlock.' : 'Waiting for the system switch.'}</p>
      ) : (
        <>
          {busy && (
            <p role="status">
              <LoaderCircle size={18} aria-hidden="true" />
              Checking connection, permissions and rental times…
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          {!busy &&
            (locked ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  const field = event.currentTarget.elements.namedItem(
                    'password',
                  ) as HTMLInputElement
                  const password = field.value
                  field.value = ''
                  void verify(password)
                }}
              >
                <label>
                  Enter your CERMS password
                  <input name="password" type="password" autoFocus required autoComplete="off" />
                </label>
                <button className="primary" type="submit">
                  <LockKeyhole size={16} />
                  Unlock and refresh
                </button>
              </form>
            ) : (
              <button className="primary" onClick={() => void verify()}>
                Retry refresh
              </button>
            ))}
          <button
            className="workstation-signout"
            onClick={() => {
              pending.current?.abort()
              pending.current = null
              void disconnect().catch(() => window.location.reload())
            }}
          >
            Sign out
          </button>
        </>
      )}
    </dialog>
  )
}

export function WorkstationSettings({ uid }: { uid: string }) {
  const [saved, setSaved] = useState(() => readWorkstationPolicy(uid))
  const [draft, setDraft] = useState(saved)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  function edit(patch: Partial<WorkstationPolicy>) {
    setDraft({ ...draft, ...patch })
    setNotice('')
    setError('')
  }
  async function save() {
    setBusy(true)
    setError('')
    try {
      localStorage.setItem(workstationKey(uid), JSON.stringify(draft))
      try {
        await window.desktop.configureWorkstation(draft)
      } catch (failure) {
        localStorage.setItem(workstationKey(uid), JSON.stringify(saved))
        throw failure
      }
      setSaved(draft)
      setNotice('Workstation settings saved.')
    } catch {
      setError('Could not save workstation settings. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="panel settings-card workstation-settings" aria-label="Workstation lock">
      <h2>
        <LockKeyhole size={19} />
        Workstation lock
      </h2>
      <p>
        CERMS checks your connection, permissions and rental times after wake or screen unlock.
        Choose when to require your CERMS password on this computer.
      </p>
      <label>
        <input
          type="checkbox"
          checked={draft.lockOnSleep}
          onChange={(e) => edit({ lockOnSleep: e.target.checked })}
        />
        Require password after sleep or screen lock
      </label>
      <label>
        Lock when this computer is idle
        <select
          value={draft.idleMinutes}
          onChange={(e) =>
            edit({ idleMinutes: Number(e.target.value) as WorkstationPolicy['idleMinutes'] })
          }
        >
          {idleChoices.map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes ? minutes + ' minutes' : 'Never'}
            </option>
          ))}
        </select>
      </label>
      <div className="sound-actions">
        <button
          className="primary"
          disabled={
            busy ||
            (draft.lockOnSleep === saved.lockOnSleep && draft.idleMinutes === saved.idleMinutes)
          }
          onClick={() => void save()}
        >
          Save lock settings
        </button>
        <button
          disabled={busy}
          onClick={() =>
            void window.desktop
              .lockWorkstation()
              .catch(() => setError('Unable to lock CERMS. Sign out instead.'))
          }
        >
          Lock now
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
