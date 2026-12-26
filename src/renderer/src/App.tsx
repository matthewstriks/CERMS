import { requestNotificationSound } from './lib/notification-audio'
import { hasStaffPermission } from '../../domain/staff-permissions'
import BrandLogo from './components/BrandLogo'
import AnnouncementBanners from './components/AnnouncementBanners'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Bug, CircleHelp, ChevronRight, LogOut, Moon, Sun } from 'lucide-react'
import TrainingLauncher from './components/TrainingLauncher'
import ServiceStatus from './components/ServiceStatus'
import { useWorkstationRevision } from './components/Workstation'
import { modules } from './lib/modules'
import { prepareScreen, screens } from './lib/workspace-startup'
import type { ModuleId } from './lib/modules'
import { Badge } from './components/ui'
import { useQuery } from './lib/data'
import SystemSwitcher from './components/SystemSwitcher'
import { canSwitchSystems } from '../../shared/firebase-policy'
import { canManageMembers } from '../../shared/member-management-policy'
import { canCreateDevMember } from '../../shared/dev-member-policy'
import { useMembershipSession } from './lib/membership-session'
import { useDesktopNotifications } from './lib/desktop-notifications'
import { useAdmissionsFeed } from './lib/admissions-feed'
import { getFirebaseServices } from '../../data/firebase-membership'
import { diagnosticEvent } from '../../shared/diagnostics'
const Activity = lazy(screens.activity)
const Members = lazy(screens.members)
const Products = lazy(screens.products)
const Registers = lazy(screens.registers)
const PointOfSale = lazy(screens.sales)
const History = lazy(screens.history)
const Staff = lazy(screens.staff)
const Reports = lazy(screens.reports)
const Messages = lazy(screens.messages)
const Settings = lazy(screens.settings)

function readRoute(): ModuleId {
  const id = window.location.hash.slice(1)
  return modules.find((module) => module.id === id)?.id ?? 'overview'
}
export default function App({
  practice,
  onVisitsReady,
}: {
  practice?: { tabs: readonly string[]; onNavigate(tab: string): void }
  onVisitsReady?: () => void
} = {}) {
  const membership = useMembershipSession()
  const workstationRevision = useWorkstationRevision()
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [bugReportError, setBugReportError] = useState('')
  const messagingUid = membership.reader?.uid
  const messagingBusiness = membership.reader?.club
  const notifications = useDesktopNotifications(
    practice || membership.switching ? undefined : messagingUid, messagingBusiness,
  )
  useEffect(() => {
    let active = true
    let stop: (() => void) | undefined
    setUnreadMessages(0)
    if (messagingUid && messagingBusiness && !membership.switching) {
      void import('../../data/firebase-messaging')
        .then((m) => {
          if (active)
            stop = m
              .createMessaging({ uid: messagingUid, club: messagingBusiness })
              .subscribeUnreadCount(
                (count) => {
                  if (active) setUnreadMessages(count)
                  if (active && !practice && count === 0) window.desktop.notifyUnread(false)
                },
                () => {
                  if (active) requestNotificationSound('message')
                },
                () => {
                  if (active && !practice) window.desktop.notifyUnread(true)
                },
              )
        })
        .catch(() => {
          if (active) setUnreadMessages(0)
        })
    }
    return () => {
      active = false
      stop?.()
    }
  }, [messagingUid, messagingBusiness, membership.switching, workstationRevision])
  const info = useQuery(() => window.desktop.getAppInfo(), [])
  const allowedRoute = () => {
    const route = readRoute()
    return !practice || practice.tabs.includes(route) ? route : 'overview'
  }
  const [route, setRoute] = useState<ModuleId>(allowedRoute)
  const admissions = useAdmissionsFeed(
    membership.reader, route === 'overview' || route === 'activity',
    !practice && !!notifications.supported && notifications.preference.rentals,
  )
  const [newMemberRequested, setNewMemberRequested] = useState(false)
  const consumeNewMember = useCallback(() => setNewMemberRequested(false), [])
  const canCreateMember = canCreateDevMember(
    membership.reader?.uid ?? '',
    membership.reader?.club ?? '',
  )
  useEffect(() => {
    const unsubscribe = window.desktop.onNewMember(() => {
      // Keep an open form's draft intact, and never stack native dialogs.
      if (
        onVisitsReady ||
        !canCreateMember ||
        membership.switching ||
        document.querySelector('dialog[open]')
      )
        return
      setNewMemberRequested(true)
      window.location.hash = 'members'
      setRoute('members')
    })
    void window.desktop.setNewMemberAvailable(
      canCreateMember && !membership.switching && !onVisitsReady,
    )
    return () => {
      unsubscribe()
      void window.desktop.setNewMemberAvailable(false)
    }
  }, [canCreateMember, membership.switching, onVisitsReady, workstationRevision])
  const canUsePos =
    !!membership.reader &&
    hasStaffPermission(membership.reader.uid, 'processSales', membership.reader.permissions)
  useEffect(() => {
    const unsubscribe = window.desktop.onNewOrder(() => {
      if (
        onVisitsReady ||
        !canUsePos ||
        membership.switching ||
        document.querySelector('dialog[open]')
      )
        return
      window.location.hash = 'sales'
      setRoute('sales')
    })
    void window.desktop.setNewOrderAvailable(canUsePos && !membership.switching && !onVisitsReady)
    return () => {
      unsubscribe()
      void window.desktop.setNewOrderAvailable(false)
    }
  }, [canUsePos, membership.switching, onVisitsReady, workstationRevision])
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const sync = () => setRoute(allowedRoute())
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  useEffect(() => {
    if (!onVisitsReady) title.current?.focus()
  }, [route, onVisitsReady])
  useEffect(() => {
    diagnosticEvent(`navigation.${route}`)
    document.title = `CERMS · ${modules.find((module) => module.id === route)?.label}`
    practice?.onNavigate(route)
  }, [route])
  const current = modules.find((module) => module.id === route) ?? modules[0]
  const staffNameParts = (membership.reader?.staffName ?? '').trim().split(/\s+/)
  const staffInitials = (
    (staffNameParts[0]?.[0] ?? '') +
    (staffNameParts.length > 1 ? (staffNameParts.at(-1)?.[0] ?? '') : '')
  ).toUpperCase()
  const readOnlyPage =
    (route === 'members' &&
      !canManageMembers(
        membership.reader?.uid ?? '',
        membership.reader?.club ?? '',
        membership.reader?.permissions,
      )) ||
    ((route === 'activity' || route === 'overview') && !canUsePos)
  return (
    <div className="app-layout" inert={!!onVisitsReady}>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault()
          title.current?.focus()
        }}
      >
        Skip to content
      </a>
      <aside className="sidebar">
        <div className="brand">
          <BrandLogo />
          <div>
            CERMS<span>CLUB MANAGEMENT</span>
          </div>
        </div>
        <div className="club-switcher">
          <div className="club-avatar">{membership.reader?.club.slice(0, 2).toUpperCase()}</div>
          <div>
            <strong>{membership.reader?.club}</strong>
            <span>Signed in</span>
          </div>
        </div>
        {!practice && canSwitchSystems(membership.reader?.uid) && <SystemSwitcher />}
        <nav aria-label="Main navigation">
          {['Workspace', 'Operations', 'Insights', 'Administration'].map((group) => (
            <div className="nav-group" key={group}>
              <div className="nav-label">{group}</div>
              {modules
                .filter(
                  (module) =>
                    module.group === group && (!practice || practice.tabs.includes(module.id)),
                )
                .map((module) => (
                  <a
                    key={module.id}
                    href={`#${module.id}`}
                    onPointerEnter={() => prepareScreen(module.id, membership.reader)}
                    onFocus={() => prepareScreen(module.id, membership.reader)}
                    className={`nav-item ${route === module.id ? 'active' : ''}`}
                    aria-current={route === module.id ? 'page' : undefined}
                  >
                    <module.icon size={18} />
                    {module.label}
                    {module.id === 'messages' && unreadMessages > 0 ? (
                      <span
                        className="nav-unread-badge"
                        title={`${unreadMessages} unread messages`}
                      >
                        <span aria-hidden="true">
                          {unreadMessages > 99 ? '99+' : unreadMessages}
                        </span>
                        <span className="sr-only">
                          {unreadMessages} unread {unreadMessages === 1 ? 'message' : 'messages'}
                        </span>
                      </span>
                    ) : route === module.id ? (
                      <span className="active-dot" />
                    ) : null}
                  </a>
                ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="avatar staff-avatar">{staffInitials}</div>
          <div>
            <strong>{membership.reader?.staffName}</strong>
            <small>Staff account</small>
          </div>
          <button
            aria-label="Sign out"
            title="Sign out"
            onClick={() => {
              void membership.disconnect().catch(() => window.location.reload())
            }}
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <div className="main-layout">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace
            <ChevronRight size={14} />
            <span>{current.label}</span>
          </div>
          <div className="topbar-right">
            <span>CERMS {info.data?.version ?? '…'}</span>
            {!practice && <TrainingLauncher />}
            {!practice && (
              <button
                aria-label="CERMS Assistant"
                title="CERMS Assistant"
                disabled={membership.switching}
                onClick={async () => {
                  if (!membership.reader) return
                  try {
                    const user = getFirebaseServices().auth.currentUser
                    if (!user?.email) throw Error('Your signed-in email is unavailable.')
                    setBugReportError('')
                    await window.desktop.setAssistantUser({
                      uid: membership.reader.uid,
                      name: membership.reader.staffName,
                      email: user.email,
                      business: membership.reader.club,
                    })
                    await window.desktop.openAssistant()
                  } catch (error) {
                    setBugReportError(
                      error instanceof Error ? error.message : 'Unable to open CERMS Assistant.',
                    )
                  }
                }}
              >
                <CircleHelp size={18} />
              </button>
            )}
            {!practice && (
              <button
                aria-label="Report a bug"
                title="Report a bug"
                onClick={async () => {
                  if (!membership.reader) return
                  try {
                    const user = getFirebaseServices().auth.currentUser
                    if (!user?.email) throw new Error('Your signed-in email is unavailable.')
                    setBugReportError('')
                    await window.desktop.openBugReport({
                      token: await user.getIdToken(),
                      email: user.email,
                      uid: membership.reader.uid,
                      business: membership.reader.club,
                    })
                  } catch (error) {
                    setBugReportError(
                      error instanceof Error ? error.message : 'Unable to open bug reporting.',
                    )
                  }
                }}
                disabled={membership.switching}
              >
                <Bug size={18} />
              </button>
            )}
            <button
              className="theme-toggle"
              aria-label={
                membership.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
              }
              title={membership.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={membership.theme === 'dark'}
              disabled={membership.savingTheme || membership.switching}
              onClick={() => void membership.toggleTheme()}
            >
              {membership.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {!practice && <ServiceStatus key={workstationRevision} compact />}
          </div>
        </header>
        {!practice && <AnnouncementBanners />}
        <main id="main-content">
          {bugReportError && (
            <p className="inline-error" role="alert">
              {bugReportError}
            </p>
          )}
          {membership.themeError && (
            <p className="inline-error" role="alert">
              {membership.themeError}
            </p>
          )}
          {membership.sessionError && (
            <p className="inline-error" role="alert">
              {membership.sessionError}
            </p>
          )}
          <div className="page-heading">
            <div>
              <div className="eyebrow">CLUB ENTERTAINMENT RECORD MANAGEMENT SYSTEM</div>
              <h1 tabIndex={-1} ref={title}>
                {current.label}
              </h1>
              <p>{current.description}</p>
            </div>
            {readOnlyPage && <Badge>Read only</Badge>}
          </div>
          <Suspense
            fallback={
              <div className="empty" role="status">
                Loading workspace…
              </div>
            }
          >
            {route === 'overview' || route === 'activity' ? (
              <Activity {...admissions} showRentalAlerts={route === 'overview'} onReady={onVisitsReady} />
            ) : route === 'members' ? (
              <Members createRequested={newMemberRequested} onCreateHandled={consumeNewMember} />
            ) : route === 'history' ? (
              <History key={`${membership.reader?.uid}:${membership.reader?.club}`} />
            ) : route === 'sales' ? (
              <PointOfSale key={`${membership.reader?.uid}:${membership.reader?.club}:${route}`} />
            ) : route === 'products' ? (
              <Products key={`${membership.reader?.uid}:${membership.reader?.club}`} />
            ) : route === 'registers' ? (
              <Registers key={`${membership.reader?.uid}:${membership.reader?.club}`} />
            ) : route === 'staff' ? (
              <Staff key={`${membership.reader?.uid}:${membership.reader?.club}`} />
            ) : route === 'reports' ? (
              <Reports key={`${membership.reader?.uid}:${membership.reader?.club}`} />
            ) : route === 'messages' ? (
              <Messages key={`${membership.reader?.uid}:${membership.reader?.club}`} />
            ) : route === 'settings' ? (
              <Settings practice={!!practice} notifications={notifications} />
            ) : (
              <section className="panel unavailable-module">
                <current.icon size={28} aria-hidden="true" />
                <h2>Not implemented yet</h2>
                <p>{current.label} is not available yet.</p>
              </section>
            )}
          </Suspense>
          <footer className="content-footer">
            <span>CERMS · Club Entertainment Record Management System</span>
            <span>Version {info.data?.version ?? '…'}</span>
          </footer>
        </main>
      </div>
    </div>
  )
}
