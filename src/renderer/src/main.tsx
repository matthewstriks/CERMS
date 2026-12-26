import { NotificationSoundProvider } from './lib/notification-sounds'
import { AnnouncementsProvider } from './lib/announcements'
import AppUpdates from './components/AppUpdates'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import AuthGate from './features/AuthGate'
import { WorkstationBoundary } from './components/Workstation'
import { ErrorBoundary } from './components/ui'
import './styles.css'
import { MembershipSessionProvider } from './lib/membership-session'
import { installRendererDiagnostics } from './lib/diagnostics'

installRendererDiagnostics()
// Constant main-process lookup; questions cannot supply identities or permission flags.
Object.defineProperty(window, '__cermsAssistantAccess', {
  value: () =>
    import('../../data/firebase-assistant-access').then((module) =>
      module.readAssistantAccessSnapshot(),
    ),
  configurable: false,
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <MembershipSessionProvider>
        <NotificationSoundProvider>
          <AnnouncementsProvider>
            <WorkstationBoundary>
              <AuthGate />
              <AppUpdates />
            </WorkstationBoundary>
          </AnnouncementsProvider>
        </NotificationSoundProvider>
      </MembershipSessionProvider>
    </ErrorBoundary>
  </StrictMode>,
)
