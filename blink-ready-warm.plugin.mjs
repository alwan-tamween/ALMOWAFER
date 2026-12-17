// BlinkVM ready-clone warm for the dev server (dev only; a no-op everywhere else).
//
// Before a BlinkVM team ready clone is paused, its host sends one warm-up `GET /` to every listening port (sandbox
// host/internal/sbx/readywarm.go warmPort: Host 127.0.0.1:<port>, User-Agent blinkvm-ready-warm). E2B never sends it.
//
// Right after a create, the app's setupSandbox rewrites src/routes/__root.tsx (it injects the project id) and the
// agent's first save changes route files too. On a fresh clone the dev server's FIRST route-file change costs ~0.5 s
// of one-time work (module loading and compiling in the router/HMR path, ~1 CPU-s): prod Dec 16, a GET 1 s after the
// first __root.tsx edit took 588 ms p50 vs 132 ms after a second edit. Pre-paying it with a touch (mtime only) on the
// clone before its pause brought the first real edit's GET to 136 ms p50 (n=6).
//
// On that one request (exact host shape, loopback only, once per process) this middleware touches the route file —
// content and every other file stay byte-identical — waits for the watcher to report the change, then lets the
// request through, so the `GET /` renders through the invalidated module graph before the host pauses the clone.
import fs from 'node:fs'
import path from 'node:path'

export const READY_WARM_UA = 'blinkvm-ready-warm'
export const READY_WARM_ROUTE_FILE = 'src/routes/__root.tsx'
const DONE = Symbol.for('blink.readyWarm.done')

function isLoopback(addr) {
  return addr === '127.0.0.1' || addr === '::ffff:127.0.0.1' || addr === '::1'
}

/** The host's ready-clone warm-up, exactly as warmPort sends it to this server's own port. */
export function isReadyWarmRequest(req) {
  if (req.method !== 'GET' || req.url !== '/') return false
  const sock = req.socket || {}
  if (!isLoopback(sock.remoteAddress)) return false
  const h = req.headers || {}
  if (h['user-agent'] !== READY_WARM_UA) return false
  if (!sock.localPort || h.host !== `127.0.0.1:${sock.localPort}`) return false
  // A page in the box (or any browser) sends fetch metadata or an origin; the host never does.
  if (h.origin || h.referer || h['sec-fetch-site'] || h['sec-fetch-mode'] || h['sec-fetch-dest']) return false
  return true
}

/**
 * Touch `abs` (mtime only) and resolve once the dev server's watcher reports it changed, plus `settleMs` for the
 * change handlers to start; false when the file is missing or no change event comes within `waitMs`.
 */
export function touchAndWait(server, abs, { waitMs = 1000, settleMs = 100, fsImpl = fs } = {}) {
  if (!fsImpl.existsSync(abs)) return Promise.resolve(false)
  return new Promise((resolve) => {
    let done = false
    const finish = (ok) => {
      if (done) return
      done = true
      server.watcher.off('change', onChange)
      clearTimeout(timer)
      if (ok) setTimeout(() => resolve(true), settleMs)
      else resolve(false)
    }
    const onChange = (p) => {
      if (path.resolve(p) === abs) finish(true)
    }
    const timer = setTimeout(() => finish(false), waitMs)
    server.watcher.on('change', onChange)
    const now = new Date()
    try {
      fsImpl.utimesSync(abs, now, now)
    } catch {
      finish(false)
    }
  })
}

export function blinkReadyWarmPlugin(opts = {}) {
  return {
    name: 'blink-ready-warm',
    apply: 'serve',
    configureServer(server) {
      const abs = path.resolve(opts.root || server.config.root, opts.file || READY_WARM_ROUTE_FILE)
      server.middlewares.use((req, res, next) => {
        if (!isReadyWarmRequest(req) || globalThis[DONE]) return next()
        globalThis[DONE] = true
        touchAndWait(server, abs, opts).then(
          () => next(),
          () => next(),
        )
      })
    },
  }
}

/** Tests only: forget that this process already warmed. */
export function resetReadyWarmForTest() {
  globalThis[DONE] = false
}
