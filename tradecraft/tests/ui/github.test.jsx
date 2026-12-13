import { afterEach, expect, jest, test } from '@jest/globals'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import GitHubProfiles from '../../src/Pages/GitHubProfiles'

jest.mock('../../src/config', () => ({ githubTimeoutMs: 10000 }))

afterEach(() => {
  delete globalThis.fetch
  delete globalThis.IntersectionObserver
})

function response(data, { status = 200, link = '' } = {}) {
  return { ok: status === 200, status, json: async () => data, headers: { get: () => link } }
}

async function search(username) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('GitHub username'), username)
  await user.click(screen.getByRole('button', { name: 'Find profile' }))
  return user
}

const profile = { login: 'octocat', name: 'The Octocat', followers: 4, public_repos: 2 }
const frontPage = response([{ id: 1, name: 'first-repo' }], { link: '<https://api.github.com/>; rel="next"' })

test('shows loading and retries a failed page without dropping previous repositories', async () => {
  let resolveProfile
  globalThis.fetch = jest.fn()
    .mockReturnValueOnce(new Promise((resolve) => { resolveProfile = resolve }))
    .mockResolvedValueOnce(frontPage)
    .mockResolvedValueOnce(response(null, { status: 429 }))
    .mockResolvedValueOnce(response([{ id: 2, name: 'second-repo' }]))
  render(<GitHubProfiles />)
  const user = await search('octocat')
  expect(screen.getByRole('status')).toHaveTextContent('Looking up GitHub profile')
  resolveProfile(response(profile))
  expect(await screen.findByRole('heading', { name: 'The Octocat' })).toBeInTheDocument()
  await user.click(await screen.findByRole('button', { name: 'Load more repositories' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(/rate limit/i)
  expect(screen.getByRole('link', { name: 'first-repo' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /retry/i }))
  expect(await screen.findByRole('link', { name: 'second-repo' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'first-repo' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Load more repositories' })).not.toBeInTheDocument()
  expect(globalThis.fetch.mock.calls.map(([url]) => url.split('page=').at(-1)).slice(1)).toEqual(['1', '2', '2'])
})

test('opt-in infinite scroll appends the next page when the sentinel is visible', async () => {
  let onIntersect
  const disconnect = jest.fn()
  globalThis.IntersectionObserver = function Observer(callback) {
    onIntersect = callback
    return { observe: jest.fn(), disconnect }
  }
  globalThis.fetch = jest.fn().mockResolvedValueOnce(response(profile))
    .mockResolvedValueOnce(frontPage).mockResolvedValueOnce(response([{ id: 2, name: 'second-repo' }]))
  render(<GitHubProfiles />)
  const user = await search('octocat')
  await screen.findByRole('link', { name: 'first-repo' })
  expect(onIntersect).toBeUndefined()
  await user.click(screen.getByRole('checkbox', { name: 'Load more while scrolling' }))
  await act(async () => onIntersect([{ isIntersecting: true }]))
  expect(await screen.findByRole('link', { name: 'second-repo' })).toBeInTheDocument()
  expect(disconnect).toHaveBeenCalled()
})

test('a new lookup aborts the previous profile request and never shows its late result', async () => {
  let resolvePrevious
  globalThis.fetch = jest.fn()
    .mockReturnValueOnce(new Promise((resolve) => { resolvePrevious = resolve }))
    .mockResolvedValueOnce(response({ login: 'hubot', followers: 0, public_repos: 0 }))
    .mockResolvedValueOnce(response([]))
  render(<GitHubProfiles />)
  const user = await search('octocat')
  const input = screen.getByLabelText('GitHub username')
  await user.clear(input)
  await user.type(input, 'hubot')
  await user.click(screen.getByRole('button', { name: 'Find profile' }))
  expect(await screen.findByRole('heading', { name: 'hubot' })).toBeInTheDocument()
  expect(globalThis.fetch.mock.calls[0][1].signal.aborted).toBe(true)
  await act(async () => resolvePrevious(response(profile)))
  expect(screen.queryByRole('heading', { name: 'The Octocat' })).not.toBeInTheDocument()
})

test('invalid usernames do not trigger a request', async () => {
  globalThis.fetch = jest.fn()
  render(<GitHubProfiles />)
  await search('invalid/name')
  expect(screen.getByLabelText('GitHub username')).toHaveAccessibleDescription(/enter a valid github username/i)
  expect(globalThis.fetch).not.toHaveBeenCalled()
})
