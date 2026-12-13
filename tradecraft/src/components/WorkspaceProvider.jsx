import { useRef } from 'react'
import { useFetchData } from '../hooks/useFetchData'
import { emptyBookings } from '../services/bookings'
import { dbApi } from '../services/dbApi'
import { WorkspaceContext } from './workspaceContext'
import Loading from './Loading'
import ErrorState from './ErrorState'
import { useState } from 'react'

export default function WorkspaceProvider({ user, children }) {
  const { data, loading, error, retry } = useFetchData(() => user ? dbApi('workspace') : null, [user?.id])
  const [updated, setUpdated] = useState(null)
  const queue = useRef(Promise.resolve())

  function mutate(path, body) {
    const next = queue.current.then(async () => {
      const workspace = await dbApi(path, body)
      setUpdated(workspace)
    })
    queue.current = next.catch(() => {})
    return next
  }

  if (user && loading) return <Loading full label="Loading workspace…" />
  if (user && error) return <ErrorState message={error.message} onRetry={retry} />
  const workspace = updated || data || {
    bookings: emptyBookings, skills: { teaches: [], learning: [] }, reviewsGiven: [], reviewsReceived: [],
  }
  return <WorkspaceContext.Provider value={{ ...workspace, mutate }}>{children}</WorkspaceContext.Provider>
}
