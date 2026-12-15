import { useCallback, useEffect, useState } from 'react'
import { fetchGitHubRepos } from '../services/github'

// Mount a fresh instance for each profile. Keep successful pages when later requests fail.
/** Paginated GitHub repository loader that deduplicates results across pages by repo ID. */
export function useGitHubRepos(login) {
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ page: 0, attempt: 0, items: [], hasNext: false, error: null })
  const loading = result.page !== page || result.attempt !== attempt

  useEffect(() => {
    const controller = new AbortController()
    fetchGitHubRepos(login, page, controller.signal).then(({ items, hasNext }) => {
      if (controller.signal.aborted) return
      setResult((previous) => ({
        page, attempt, hasNext, error: null,
        items: [...new Map([...previous.items, ...items].map((repo) => [repo.id, repo])).values()],
      }))
    }).catch((error) => {
      if (controller.signal.aborted) return
      setResult((previous) => ({ ...previous, page, attempt, error }))
    })
    return () => controller.abort()
  }, [login, page, attempt])

  const canLoadMore = !loading && !result.error && result.hasNext
  const loadMore = useCallback(() => {
    if (canLoadMore) setPage(page + 1)
  }, [canLoadMore, page])
  const retry = useCallback(() => setAttempt((current) => current + 1), [])

  return { items: result.items, loading, error: loading ? null : result.error, canLoadMore, loadMore, retry }
}
