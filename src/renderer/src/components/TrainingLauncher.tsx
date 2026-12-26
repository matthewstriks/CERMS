import { useEffect, useState } from 'react'
import { GraduationCap } from 'lucide-react'
import {
  assignedTrainingTrack,
  trainingCourseVersion,
  type TrainingTrack,
} from '../../../domain/practice-training'
import { useMembershipSession } from '../lib/membership-session'

export default function TrainingLauncher({ settings = false }: { settings?: boolean }) {
  const { reader, switching } = useMembershipSession()
  const track = reader ? assignedTrainingTrack(reader) : 'employee'
  const key = JSON.stringify([
    'cerms-training-complete',
    trainingCourseVersion,
    reader?.uid,
    reader?.club,
    track,
  ])
  const [, refresh] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const complete = (() => {
    try {
      return localStorage.getItem(key) === 'complete'
    } catch {
      return false
    }
  })()
  useEffect(() => {
    const update = () => refresh((n) => n + 1)
    window.addEventListener('cerms:training-completed', update)
    return () => window.removeEventListener('cerms:training-completed', update)
  }, [])
  async function open(selected: TrainingTrack = track) {
    if (!reader || busy) return
    const currentKey = JSON.stringify([
      'cerms-training-complete',
      trainingCourseVersion,
      reader.uid,
      reader.club,
      selected,
    ])
    setBusy(true)
    setError('')
    try {
      const result = await window.desktop.openTraining({ track: selected })
      if (result?.completed) {
        localStorage.setItem(currentKey, 'complete')
        window.dispatchEvent(new Event('cerms:training-completed'))
      }
    } catch {
      setError(
        'Training could not be opened or its completion could not be remembered. Please try again.',
      )
    } finally {
      setBusy(false)
    }
  }
  if (!reader || (!settings && complete)) return null
  const button = (
    <button
      aria-label={settings ? 'Start staff training' : 'Staff training'}
      disabled={switching || busy}
      onClick={() => void open()}
    >
      <GraduationCap size={18} />
      {settings ? (complete ? 'Practice again' : 'Start training') : 'Training'}
    </button>
  )
  return settings ? (
    <section className="panel settings-card full-width" aria-label="Staff training">
      <h2>Staff training</h2>
      <p>
        {track === 'management'
          ? 'Manager/owner course · daily work, catalog configuration and staff creation.'
          : 'Employee course · members, admissions, checkout, registers, history and messages.'}{' '}
        {complete
          ? 'Completed on this computer. You can practice again any time.'
          : 'Finish every lesson and exercise to complete training.'}
      </p>
      {button}
      {track === 'management' && (
        <button disabled={switching || busy} onClick={() => void open('employee')}>
          Practice employee course
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  ) : (
    <>
      {button}
      {error && <span role="alert">{error}</span>}
    </>
  )
}
