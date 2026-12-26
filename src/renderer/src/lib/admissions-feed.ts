import { useEffect, useRef, useState } from 'react'
import type { MembershipReader } from '../../../data/membership-contracts'
import type { AdmissionsState } from '../../../domain/admissions'

const connecting: AdmissionsState = { rows: [], status: 'connecting' }

// One subscription shared by Overview, Admissions and optional background reminders.
export function useAdmissionsFeed(
  reader: MembershipReader | null,
  visible: boolean,
  remind: boolean,
) {
  const [revision, setRevision] = useState(0)
  const [feed, setFeed] = useState<{
    reader: MembershipReader
    visible: boolean
    state: AdmissionsState
  }>()
  const enabled = visible || remind
  const sent = useRef<string | undefined>(undefined)
  useEffect(() => {
    setFeed(undefined)
    if (!reader || !enabled) return
    let active = true
    let unsubscribe: (() => void) | undefined
    const receive = (state: AdmissionsState) => {
      if (active) setFeed({ reader, visible, state })
    }
    void import('../../../data/firebase-admissions')
      .then((client) => {
        if (active)
          unsubscribe = client.subscribeAdmissions(
            { uid: reader.uid, club: reader.club, rentalsOnly: !visible },
            receive,
          )
      })
      .catch(() =>
        receive({
          rows: [],
          status: 'error',
          error: 'Admissions could not be loaded. Please try again.',
        }),
      )
    return () => {
      active = false
      unsubscribe?.()
    }
  }, [reader, revision, enabled, visible])
  const state = feed && feed.reader === reader && feed.visible === visible ? feed.state : connecting
  useEffect(() => {
    if (!remind) {
      sent.current = undefined
      return
    }
    const times =
      state.status === 'live'
        ? state.rows.flatMap((row) =>
            row.active && row.rentalEnabled && row.expiresAt !== null ? [row.expiresAt] : [],
          )
        : null
    const key = JSON.stringify(times)
    if (sent.current === key) return
    sent.current = key
    void window.desktop.setRentalTimes(times).catch(() => {
      sent.current = undefined
    })
  }, [state, remind])
  return { state, retry: () => setRevision((value) => value + 1) }
}
