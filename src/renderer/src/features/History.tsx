import { useMemo, useState } from 'react'
import { useMembershipSession } from '../lib/membership-session'
import { createPos } from '../../../data/firebase-pos'
import SalesHistory from './pos/SalesHistory'
import ActivityHistory from './history/ActivityHistory'
import './pos/Pos.css'
import './history/History.css'

export default function History() {
  const { reader } = useMembershipSession()
  const client = useMemo(() => (reader ? createPos(reader) : null), [reader])
  const [tab, setTab] = useState<'sales' | 'activity'>('sales')
  if (!reader || !client) return null
  return (
    <>
      <div className="toolbar">
        <div className="tabs" role="group" aria-label="History sections">
          <button
            aria-pressed={tab === 'sales'}
            className={tab === 'sales' ? 'selected' : ''}
            onClick={() => setTab('sales')}
          >
            Sales & payments
          </button>
          <button
            aria-pressed={tab === 'activity'}
            className={tab === 'activity' ? 'selected' : ''}
            onClick={() => setTab('activity')}
          >
            Activity & rentals
          </button>
        </div>
      </div>
      {tab === 'sales' ? <SalesHistory client={client} /> : <ActivityHistory reader={reader} />}
    </>
  )
}
