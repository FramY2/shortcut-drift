import path from 'node:path'
import { stat, realpath } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const virtualOrigin = 'https://shortcut-drift.test'
const types = {
  '.html': 'text/html', '.htm': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json',
  '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
  '.avif': 'image/avif', '.gif': 'image/gif', '.map': 'application/json', '.txt': 'text/plain'
}

export async function resolveTarget(input) {
  if (typeof input !== 'string' || !input.trim()) throw new TypeError('Expected a local HTML file or loopback URL')
  if (/^https?:/i.test(input)) {
    const url = new URL(input)
    if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.username || url.password) {
      throw new TypeError('Only localhost, 127.0.0.1 or [::1] URLs without credentials are supported')
    }
    return { url: url.href, origin: url.origin, root: null, label: url.host + url.pathname }
  }
  const inputPath = input.startsWith('file:') ? fileURLToPath(input) : input
  if (/^[A-Za-z][A-Za-z0-9+.-]*:\/\//.test(inputPath) || /^[\\/]{2}/.test(inputPath)) {
    throw new TypeError('Use an HTML file on this computer or a local test server')
  }
  let entry = await realpath(path.resolve(inputPath))
  if ((await stat(entry)).isDirectory()) entry = await realpath(path.join(entry, 'index.html'))
  if (!/\.html?$/i.test(entry) || !(await stat(entry)).isFile()) throw new TypeError('Expected a local HTML file')
  const label = path.basename(entry)
  return { url: virtualOrigin + '/' + encodeURIComponent(label), origin: virtualOrigin, root: path.dirname(entry), label }
}

export async function localAsset(root, pathname) {
  let clean
  try { clean = decodeURIComponent(pathname) } catch { return null }
  if (/[\\:\0]/.test(clean) || clean.split('/').some(part => part.startsWith('.'))) return null
  const localPath = path.join(root, clean === '/' ? 'index.html' : clean)
  const type = types[path.extname(localPath).toLowerCase()]
  if (!type) return null
  try {
    const file = await realpath(localPath)
    const rel = path.relative(root, file)
    if (path.isAbsolute(rel) || rel.split(path.sep).some(segment => segment.startsWith('.'))) return null
    if (!(await stat(file)).isFile()) return null
    return { path: file, contentType: type }
  } catch { return null }
}

// Route a built site without binding a port. A live local dev server may instead
// handle its own requests. Only use targets built from code you trust.
export async function configureTarget(context, target, issues) {
  await context.routeWebSocket('**/*', socket => socket.close())
  await context.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const important = ['script', 'document', 'stylesheet'].includes(request.resourceType())
    if (url.origin !== target.origin) {
      if (important) issues.add('Blocked a required resource from a different origin')
      return route.abort('blockedbyclient')
    }
    if (target.root === null) return route.continue()
    const asset = await localAsset(target.root, url.pathname)
    if (!asset || !['GET', 'HEAD'].includes(request.method())) {
      if (important) issues.add('A required local resource was unavailable')
      return route.fulfill({ status: 404, body: 'Missing local asset' })
    }
    return route.fulfill(asset)
  })
}
