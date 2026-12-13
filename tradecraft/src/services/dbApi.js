export async function dbApi(path, body) {
  const options = body === undefined ? undefined : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }
  const response = await fetch(`/api/${path}`, options)
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('TradeCraft API is unavailable. Start the app with npm run dev.')
  }
  const data = await response.json()
  if (!response.ok) throw new Error(typeof data === 'string' ? data : 'Database request failed.')
  return data
}

export const fetchStudent = (id) => dbApi(`students/${encodeURIComponent(id)}`)
