import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createApi } from '../server/api.mjs'
import { serveFrontend } from '../server/static.mjs'

test('production serves SPA, assets and JSON API on the same origin', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'tradecraft-web-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, 'assets'))
  await writeFile(join(root, 'index.html'), '<main>TradeCraft</main>')
  await writeFile(join(root, 'assets', 'app.js'), 'console.log("ready")')
  const server = createApi(null, { frontend: serveFrontend(root), secureCookies: true })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const request = (path, options) => fetch(`http://127.0.0.1:${server.address().port}${path}`, options)

  const page = await request('/students')
  assert.equal(page.status, 200)
  assert.match(page.headers.get('content-type'), /^text\/html/)
  assert.match(await page.text(), /TradeCraft/)
  const asset = await request('/assets/app.js', { method: 'HEAD' })
  assert.equal(asset.status, 200)
  assert.match(asset.headers.get('content-type'), /^text\/javascript/)
  assert.equal(await asset.text(), '')
  assert.equal((await request('/assets/missing.js')).status, 404)
  assert.equal((await request('/.env')).status, 404)

  const session = await request('/api/session')
  assert.equal(session.status, 200)
  assert.equal(await session.json(), null)
  const unknown = await request('/api/unknown')
  assert.equal(unknown.status, 401)
  assert.equal(await unknown.json(), 'Sign in to access your workspace.')
  const logout = await request('/api/logout', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  })
  assert.equal(logout.status, 200)
  assert.match(logout.headers.get('set-cookie'), /; Secure\b/)
})
