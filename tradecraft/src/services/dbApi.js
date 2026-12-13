export async function dbApi(path, body) {
  const options = body === undefined ? undefined : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }
  const unavailable = 'Cannot reach the TradeCraft API. Run npm run dev from the tradecraft folder and open the URL it prints.'
  let response
  try {
    response = await fetch(`/api/${path}`, options)
  } catch (cause) {
    throw new Error(unavailable, { cause })
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error(unavailable)
  }
  const data = await response.json()
  if (!response.ok) throw new Error(typeof data === 'string' ? data : 'Database request failed.')
  return data
}

export const fetchStudent = (id) => dbApi(`students/${encodeURIComponent(id)}`)
