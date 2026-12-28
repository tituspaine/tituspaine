// This identity grants access to a private bookmark list only.
const origin = 'https://oggames.orendrix.com'
const cookieName = '__Host-og-player'
const ttl = 30 * 86400
const maxBytes = 8192
const maxSaved = 100
const routes = new Set(['/api/me', '/api/profile', '/api/login', '/api/save', '/api/logout', '/api/delete'])
const isSlug = s => typeof s === 'string' && s.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)
const random = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
  .replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
}
function sessionCookie(request) {
  const prefix = cookieName + '='
  const hits = (request.headers.get('Cookie') || '').split(';').map(x => x.trim()).filter(x => x.startsWith(prefix))
  const value = hits.length === 1 ? hits[0].slice(prefix.length) : ''
  return /^[\w-]{43}$/.test(value) ? value : ''
}
function reply(data, status = 200, session) {
  const headers = {
    'Cache-Control': 'private, no-store',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer'
  }
  if (session !== undefined) {
    headers['Set-Cookie'] = cookieName + '=' + session + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + (session ? ttl : 0)
  }
  return Response.json(data, {status, headers})
}
const fail = (status, error) => reply({error}, status)
const invalid = () => fail(400, 'Check the details and try again.')
const signIn = () => fail(401, 'Sign in to your player profile.')
const view = row => row ? {name: row.name, saved: JSON.parse(row.saved)} : null

// Count bytes even for requests without Content-Length.
async function readBody(request) {
  if (!request.body || Number(request.headers.get('Content-Length')) > maxBytes) return null
  const reader = request.body.getReader()
  const bytes = new Uint8Array(maxBytes)
  let length = 0
  try {
    for (;;) {
      const {done, value} = await reader.read()
      if (done) break
      if (value.length + length > maxBytes) {
        await reader.cancel()
        return null
      }
      bytes.set(value, length)
      length += value.length
    }
    const body = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes.subarray(0, length)))
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null
  } catch { return null }
}

const owner = '(SELECT player FROM player_sessions WHERE session_hash = ? AND expires > unixepoch())'
const readProfile = 'SELECT name, saved FROM players WHERE key_hash = ' + owner

async function openProfile(db, body, create, previous) {
  const batch = []
  let key
  if (create) {
    const name = typeof body.name === 'string' ? body.name.trim().normalize('NFC') : ''
    if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._’'-]{0,31}$/u.test(name)) {
      return fail(400, 'Choose a name of 1–32 characters starting with a letter or number.')
    }
    const saved = body.saved ?? []
    if (!Array.isArray(saved) || saved.length > maxSaved || !saved.every(isSlug)) return invalid()
    key = 'OG-' + random()
    batch.push(db.prepare('INSERT INTO players (key_hash, name, saved) VALUES (?, ?, ?)')
      .bind(await digest(key), name, JSON.stringify([...new Set(saved)])))
  } else {
    key = typeof body.key === 'string' ? body.key.trim() : ''
    if (!/^OG-[\w-]{43}$/.test(key)) return fail(401, 'Check your private recovery code.')
  }
  const playerHash = await digest(key)
  const session = random()
  const tokenHash = await digest(session)
  // Only issue a cookie after the session and its profile commit together.
  batch.push(db.prepare('INSERT INTO player_sessions (session_hash, player, expires) SELECT ?, key_hash, unixepoch() + ? FROM players WHERE key_hash = ?')
    .bind(tokenHash, ttl, playerHash))
  if (previous) batch.push(db.prepare('DELETE FROM player_sessions WHERE session_hash = ? AND EXISTS (SELECT 1 FROM player_sessions WHERE session_hash = ?)')
    .bind(previous, tokenHash))
  batch.push(
    db.prepare('DELETE FROM player_sessions WHERE rowid IN (SELECT rowid FROM player_sessions WHERE expires <= unixepoch() ORDER BY expires LIMIT 16)'),
    db.prepare('DELETE FROM player_sessions WHERE rowid IN (SELECT rowid FROM player_sessions WHERE player = ? ORDER BY expires DESC, rowid DESC LIMIT -1 OFFSET 12)').bind(playerHash),
    db.prepare(readProfile).bind(tokenHash)
  )
  const profile = view((await db.batch(batch)).at(-1).results[0])
  if (!profile) return fail(401, 'Check your private recovery code.')
  return reply(create ? {...profile, key} : profile, 200, session)
}

async function handle(request, env) {
  const url = new URL(request.url)
  const path = url.pathname
  if (url.origin !== origin || url.search || !routes.has(path)) return fail(404, 'Unknown route.')
  const read = path === '/api/me'
  if (request.method !== (read ? 'GET' : 'POST')) return fail(405, 'Method not allowed.')
  if (!read) {
    if (request.headers.get('Origin') !== origin) return fail(403, 'Use the OG Games site.')
    if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return fail(415, 'Send a JSON request.')
    }
    if (env.LIMITER) {
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
      const {success} = await env.LIMITER.limit({key: path + ':' + await digest(ip)})
      if (!success) return fail(429, 'Please wait a moment before trying again.')
    }
  }
  const db = env.DB
  const cookie = sessionCookie(request)
  const hash = cookie ? await digest(cookie) : null
  if (read) return reply(hash ? view(await db.prepare(readProfile).bind(hash).first()) : null)
  const body = await readBody(request)
  if (!body) return invalid()
  if (path === '/api/profile' || path === '/api/login') return openProfile(db, body, path === '/api/profile', hash)
  if (path === '/api/logout') {
    if (hash) await db.prepare('DELETE FROM player_sessions WHERE session_hash = ?').bind(hash).run()
    return reply(null, 200, '')
  }
  if (!hash) return signIn()
  if (path === '/api/delete') {
    await db.prepare('DELETE FROM players WHERE key_hash = ' + owner).bind(hash).run()
    return reply(null, 200, '')
  }
  if (!isSlug(body.id) || typeof body.saved !== 'boolean') return invalid()
  // Never replace a whole library from a stale browser snapshot. A D1 batch is atomic.
  const update = body.saved
    ? db.prepare("UPDATE players SET saved = json_insert(saved, '$[#]', ?) WHERE key_hash = " + owner +
      " AND json_array_length(saved) < ? AND NOT EXISTS (SELECT 1 FROM json_each(saved) WHERE value = ?)")
      .bind(body.id, hash, maxSaved, body.id)
    : db.prepare("UPDATE players SET saved = json_remove(saved, '$[' || (SELECT key FROM json_each(saved) WHERE value = ?) || ']') WHERE key_hash = " +
      owner + " AND EXISTS (SELECT 1 FROM json_each(saved) WHERE value = ?)").bind(body.id, hash, body.id)
  const [, result] = await db.batch([update, db.prepare(readProfile).bind(hash)])
  const profile = view(result.results[0])
  if (!profile) return signIn()
  if (body.saved && !profile.saved.includes(body.id)) return fail(409, 'Your library holds up to 100 games.')
  return reply(profile)
}

export async function player(request, env) {
  try { return await handle(request, env) }
  catch { return fail(503, 'Player sync is temporarily unavailable. Try again soon.') }
}
