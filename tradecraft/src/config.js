const milliseconds = Number(import.meta.env.VITE_GITHUB_TIMEOUT_MS)

export const githubTimeoutMs = Number.isInteger(milliseconds) && milliseconds >= 1000 && milliseconds <= 60000
  ? milliseconds
  : 10000
