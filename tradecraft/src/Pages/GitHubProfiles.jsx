import { memo, useEffect, useRef, useState } from 'react'
import ErrorState from '../components/ErrorState'
import Loading from '../components/Loading'
import TextField from '../components/ui/TextField'
import { useFetchData } from '../hooks/useFetchData'
import { useGitHubRepos } from '../hooks/useGitHubRepos'
import { fetchGitHubProfile, validGitHubLogin } from '../services/github'
import '../styles/GitHubProfiles.css'

// Appending a page preserves earlier repo objects, so their cards can skip re-rendering.
const ProfileRepo = memo(function ProfileRepo({ repo, login }) {
  return (
    <li className="repo-card">
      <a className="external-link" href={`https://github.com/${login}/${encodeURIComponent(repo.name)}`}>
        {repo.name}
      </a>
      <p className="repo-desc">{repo.description || 'No description provided.'}</p>
    </li>
  )
})

function ProfileRepos({ login }) {
  const { items, loading, error, canLoadMore, loadMore, retry } = useGitHubRepos(login)
  const [autoLoad, setAutoLoad] = useState(false)
  const sentinel = useRef(null)
  const supportsObserver = typeof IntersectionObserver !== 'undefined'

  useEffect(() => {
    if (!autoLoad || !canLoadMore || !supportsObserver || !sentinel.current) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect()
        loadMore()
      }
    })
    observer.observe(sentinel.current)
    return () => observer.disconnect()
  }, [autoLoad, canLoadMore, supportsObserver, loadMore])

  return (
    <section aria-labelledby="profile-repos-title">
      <h3 id="profile-repos-title">Public repositories</h3>
      {supportsObserver && (
        <label className="github-scroll-option">
          <input type="checkbox" checked={autoLoad} onChange={(event) => setAutoLoad(event.target.checked)} />
          Load more while scrolling
        </label>
      )}
      {items.length > 0 && (
        <ul className="repo-grid github-repos">
          {items.map((repo) => <ProfileRepo key={repo.id} repo={repo} login={login} />)}
        </ul>
      )}
      {loading && <Loading label="Loading repositories…" />}
      {error && <ErrorState message={error.message} onRetry={retry} />}
      {!loading && !error && !items.length && <p className="empty-state">No public repositories found.</p>}
      {canLoadMore && <button type="button" className="btn-ghost" onClick={loadMore}>Load more repositories</button>}
      <div ref={sentinel} className="github-scroll-sentinel" aria-hidden="true" />
    </section>
  )
}

function ProfileResult({ login }) {
  const { data, loading, error, retry } = useFetchData((signal) => fetchGitHubProfile(login, signal), [login])
  if (loading) return <Loading label="Looking up GitHub profile…" />
  if (error) return <ErrorState message={error.message} onRetry={retry} />

  return (
    <>
      <section className="repo-card github-profile" aria-labelledby="github-profile-title">
        <h2 id="github-profile-title">{data.name || data.login}</h2>
        <a className="external-link" href={`https://github.com/${data.login}`}>@{data.login} on GitHub</a>
        {data.bio && <p className="repo-desc">{data.bio}</p>}
        <p>{data.followers} followers · {data.public_repos} public repositories</p>
      </section>
      <ProfileRepos login={data.login} />
    </>
  )
}

export default function GitHubProfiles() {
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const [search, setSearch] = useState(null)

  function submit(event) {
    event.preventDefault()
    const login = input.trim().toLowerCase()
    if (!validGitHubLogin(login)) {
      setError('Enter a valid GitHub username (for example, octocat).')
      return
    }
    setError('')
    setSearch((previous) => ({ login, id: (previous?.id ?? 0) + 1 }))
  }

  return (
    <div className="page-content wide">
      <div className="page-header">
        <h1>GitHub profile viewer</h1>
        <p>Look up a public profile by username and browse its repositories.</p>
      </div>
      <form className="filter-bar github-lookup" onSubmit={submit} noValidate>
        <TextField id="github-username" label="GitHub username" value={input} error={error}
          onChange={(value) => { setInput(value); setError('') }} autoComplete="off" />
        <button type="submit" className="btn btn-primary">Find profile</button>
      </form>
      {search && <ProfileResult key={search.id} login={search.login} />}
    </div>
  )
}
