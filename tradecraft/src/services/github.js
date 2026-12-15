import { githubTimeoutMs } from '../config'

/** Validates GitHub username syntax (1-39 alphanumeric/single-hyphen characters). */
export function validGitHubLogin(login) {
  return /^(?!.*--)[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(login)
}

/** Performs a timed GET request against `https://api.github.com` with optional abort signal. */
export async function githubRequest(path, signal) {
  const deadline = AbortSignal.timeout(githubTimeoutMs)
  try {
    const response = await fetch(`https://api.github.com${path}`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
    })
    if (response.status === 404) throw new Error('GitHub could not find this profile or resource.')
    if (response.status === 403 || response.status === 429) {
      throw new Error('GitHub denied the request or reached its rate limit. Try again later.')
    }
    if (!response.ok) throw new Error(`GitHub is unavailable (HTTP ${response.status}).`)
    return { data: await response.json(), link: response.headers.get('link') || '' }
  } catch (error) {
    if (deadline.aborted && !signal?.aborted) throw new Error('GitHub took too long to respond. Please retry.', { cause: error })
    if (error instanceof TypeError && !signal?.aborted) throw new Error('Could not reach GitHub. Check your connection and retry.', { cause: error })
    if (error instanceof SyntaxError) throw new Error('GitHub returned an unreadable response.', { cause: error })
    throw error
  }
}

/** Fetches and validates a public GitHub user profile by username. */
export async function fetchGitHubProfile(login, signal) {
  const { data } = await githubRequest(`/users/${encodeURIComponent(login)}`, signal)
  if (typeof data?.login !== 'string' || !validGitHubLogin(data.login)) {
    throw new Error('GitHub returned an invalid profile.')
  }
  return data
}

/** Fetches a page of recently updated repositories for `login` along with pagination state. */
export async function fetchGitHubRepos(login, page, signal) {
  const { data, link } = await githubRequest(
    `/users/${encodeURIComponent(login)}/repos?sort=updated&per_page=8&page=${page}`, signal,
  )
  if (!Array.isArray(data) || data.some((repo) => !Number.isInteger(repo?.id) || typeof repo.name !== 'string')) {
    throw new Error('GitHub returned an invalid repository list.')
  }
  // Read the relation, not the URL: all requests stay on the fixed API origin.
  return { items: data, hasNext: data.length > 0 && /;\s*rel="next"/.test(link) }
}
