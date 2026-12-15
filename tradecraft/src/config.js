// Read optional GitHub request timeout override (clamped between 1s and 60s).
const milliseconds = Number(import.meta.env.VITE_GITHUB_TIMEOUT_MS)

/** Timeout in milliseconds for outbound GitHub API requests. */
export const githubTimeoutMs = Number.isInteger(milliseconds) && milliseconds >= 1000 && milliseconds <= 60000
  ? milliseconds
  : 10000
