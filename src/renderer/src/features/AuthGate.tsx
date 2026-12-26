import ServiceStatus from '../components/ServiceStatus'
import AnnouncementBanners from '../components/AnnouncementBanners'
import BrandLogo from '../components/BrandLogo'
import StartupScreen from '../components/StartupScreen'
import { prepareSignIn, useWorkspaceStartup } from '../lib/workspace-startup'
import { CircleHelp } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useMembershipSession } from '../lib/membership-session'
import { useQuery } from '../lib/data'
const App = lazy(() => import('../App'))

export default function AuthGate() {
  const session = useMembershipSession()
  const [connecting, setConnecting] = useState(false)
  const { opening, listsReady, landing, onVisitsReady } = useWorkspaceStartup(
    session.switching ? null : session.reader,
  )
  const stage = session.switching
    ? 'Switching system'
    : opening
      ? listsReady
        ? 'Connecting to admissions'
        : 'Preparing your workspace'
      : connecting
        ? 'Signing in'
        : null
  return (
    <>
      {stage && <StartupScreen status={stage} />}
      {!session.switching &&
        (session.reader ? (
          <Suspense fallback={stage ? null : <StartupScreen status="Opening workspace" />}>
            {(!opening || landing) && (
              <App
                key={JSON.stringify(session.reader.permissions)}
                onVisitsReady={opening ? onVisitsReady : undefined}
              />
            )}
          </Suspense>
        ) : (
          <Login onConnecting={setConnecting} />
        ))}
    </>
  )
}
function Login({ onConnecting }: { onConnecting(value: boolean): void }) {
  const session = useMembershipSession()
  const info = useQuery(() => window.desktop.getAppInfo(), [])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [reset, setReset] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    document.title = 'CERMS · Sign in'
    void window.desktop
      .setWindowMode('login')
      .catch(() => setError('Unable to resize the login window. Restart the app to try again.'))
  }, [])
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (reset) {
        const { requestPasswordReset } = await import('../../../data/firebase-membership')
        await requestPasswordReset(email)
        setMessage(
          'If this email belongs to an account, a password reset link has been sent. Check your inbox and spam folder.',
        )
      } else {
        onConnecting(true)
        prepareSignIn()
        await session.connect(email.trim(), password)
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to connect. Please try again.')
    } finally {
      onConnecting(false)
      setPassword('')
      setBusy(false)
    }
  }
  if (busy && !reset) return null
  return (
    <main className="login-screen">
      <AnnouncementBanners compact />
      <ServiceStatus />
      <div className="login-brand">
        <BrandLogo />
        <strong>CERMS</strong>
        <p>
          Club Entertainment Record
          <br />
          Management System
        </p>
      </div>
      {session.sessionError && (
        <p className="inline-error" role="alert">
          {session.sessionError}
        </p>
      )}
      <section className="login-panel" aria-labelledby="login-heading">
        <h1 id="login-heading">{reset ? 'Reset your password' : 'Sign in to CERMS'}</h1>
        <p>
          {reset
            ? 'Enter your account email to receive a reset link.'
            : new URL(location.href).searchParams.get('recover')==='1'
              ? 'CERMS reopened after an interruption. Sign in with the same account to recover your saved order.'
            : 'Welcome back. Sign in with your staff account.'}
        </p>
        <form onSubmit={(event) => void submit(event)}>
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            autoFocus
            required
            value={email}
            disabled={busy}
            onChange={(event) => setEmail(event.target.value)}
          />
          {!reset && (
            <>
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                disabled={busy}
                onChange={(event) => setPassword(event.target.value)}
              />
            </>
          )}
          {error && (
            <p className="inline-error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="login-confirmation" role="status">
              {message}
            </p>
          )}
          <button className="primary" type="submit" disabled={busy}>
            {busy ? (reset ? 'Sending…' : 'Signing in…') : reset ? 'Send reset link' : 'Sign in'}
          </button>
          <button
            className="text-button"
            type="button"
            disabled={busy}
            onClick={() => {
              setReset(!reset)
              setPassword('')
              setError('')
              setMessage('')
            }}
          >
            {reset ? 'Back to sign in' : 'Forgot password?'}
          </button>
        </form>
      </section>
      <footer className="login-footer">
        <button
          className="text-button"
          type="button"
          onClick={() => {
            void window.desktop
              .openLoginSupport(email.trim())
              .catch((failure) =>
                setError(failure instanceof Error ? failure.message : 'Unable to open support.'),
              )
          }}
        >
          Support
        </button>
        <button
          type="button"
          aria-label="CERMS Assistant"
          title="CERMS Assistant"
          className="text-button"
          onClick={() =>
            void window.desktop
              .openAssistant()
              .catch(() => setError('Could not open CERMS Assistant.'))
          }
        >
          <CircleHelp size={16} /> CERMS Assistant
        </button>
        <span>Version {info.data?.version ?? (info.loading ? 'loading…' : 'unavailable')}</span>
      </footer>
    </main>
  )
}
