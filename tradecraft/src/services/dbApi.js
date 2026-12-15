export async function dbApi(path, body) {
  const options = body === undefined ? undefined : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }
  const unavailable = 'Cannot reach the TradeCraft API. Check your connection or try again later.'
  let response
  try {
    response = await fetch(`/api/${path}`, options)
  } catch (cause) {
    throw new Error(unavailable, { cause })
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    if (response.ok) throw new Error('TradeCraft did not receive an API response. This site may be missing its backend or /api routing.')
    throw new Error(`${unavailable} (HTTP ${response.status})`)
  }
  let data
  try { data = await response.json() }
  catch (cause) { throw new Error('TradeCraft received an unreadable API response.', { cause }) }
  if (!response.ok) throw new Error(typeof data === 'string' ? data : 'Database request failed.')
  return data
}

export const fetchStudent = (id) => dbApi(`students/${encodeURIComponent(id)}`)
