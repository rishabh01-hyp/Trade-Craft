import { useEffect, useState, useCallback } from 'react'

/**
 * Declarative async data-fetching hook with automatic abort on unmount/dependency change
 * and an imperative `retry` callback.
 */
export function useFetchData(load, deps) {
  const [attempt, setAttempt] = useState(0)
  const requestKey = JSON.stringify([deps, attempt])
  const [result, setResult] = useState({ key: null, data: null, error: null })

  useEffect(() => {
    const controller = new AbortController()

    Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(controller.signal)
    })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key: requestKey, data, error: null })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ key: requestKey, data: null, error })
      })

    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey, attempt])

  const retry = useCallback(() => setAttempt((current) => current + 1), [])

  return {
    data: result.key === requestKey ? result.data : null,
    loading: result.key !== requestKey,
    error: result.key === requestKey ? result.error : null,
    retry,
  }
}
