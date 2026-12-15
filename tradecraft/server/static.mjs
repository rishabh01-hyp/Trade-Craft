import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
}

export function serveFrontend(root) {
  return async (req, res, path) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end()
      return
    }
    const asset = /^\/assets\/[\w.-]+$/.test(path)
    const ext = extname(path)
    const file = asset && Object.hasOwn(types, ext) ? path.slice(1)
      : path === '/favicon.ico' ? 'favicon.ico'
        : !ext && !path.startsWith('/assets/') && !path.split('/').some((part) => part.startsWith('.')) ? 'index.html' : null
    if (!file) {
      res.writeHead(404).end()
      return
    }
    let content
    try {
      content = await readFile(join(root, file))
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'EISDIR') {
        res.writeHead(404).end()
        return
      }
      console.error(error)
      res.writeHead(500).end()
      return
    }
    res.writeHead(200, {
      'Content-Type': types[extname(file)],
      'Content-Length': content.length,
      'Cache-Control': asset ? 'public, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    }).end(req.method === 'HEAD' ? undefined : content)
  }
}
