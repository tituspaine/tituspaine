import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {player} from './player.mjs'

const origin = 'https://oggames.orendrix.com'
const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')

// Emulate the D1 statement API on real SQLite with foreign keys and batch rollback.
function setup(t) {
  const sqlite = new DatabaseSync(':memory:')
  t.after(() => sqlite.close())
  sqlite.exec('PRAGMA foreign_keys = ON')
  sqlite.exec(schema)
  const DB = {
    prepare(sql) {
      const query = sqlite.prepare(sql)
      let args = []
      return {
        bind(...values) { args = values; return this },
        first() { return query.get(...args) },
        run() { return {results:query.all(...args)} }
      }
    },
    batch(statements) {
      sqlite.exec('BEGIN')
      try {
        const rows = statements.map(s => s.run())
        sqlite.exec('COMMIT')
        return rows
      } catch (e) {
        sqlite.exec('ROLLBACK')
        throw e
      }
    }
  }
  const env = {DB}
  async function request(path, body, cookie = '', options = {}) {
    const response = await player(new Request((options.host || origin) + '/api/' + path, {
      method: options.method || (body === undefined ? 'GET' : 'POST'),
      body: typeof body === 'string' ? body : JSON.stringify(body),
      headers: {Origin:origin, 'Content-Type':'application/json', Cookie:cookie, ...options.headers}
    }), env)
    const set = response.headers.get('Set-Cookie')
    assert.match(response.headers.get('Cache-Control'), /no-store/)
    assert.equal(response.headers.has('Access-Control-Allow-Origin'), false)
    return {
      status:response.status, data:await response.json(), set, cookie:set?.split(';')[0]
    }
  }
  return {sqlite, request, env}
}

test('new profile, restore on a second device, private hashed credentials, per-device logout and cascading delete', async t => {
  const {request, sqlite} = setup(t)
  assert.equal((await request('me')).data, null)
  const a = await request('profile', {name:'  René  ',saved:['cow-mobile','cow-mobile']})
  assert.equal(a.status,200)
  assert.match(a.data.key,/^OG-[\w-]{43}$/)
  assert.match(a.set,/^__Host-og-player=[\w-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000$/)
  const profile = {name:'René',saved:['cow-mobile']}
  const b = await request('login',{key:a.data.key})
  assert.deepEqual(b.data,profile)
  assert.notEqual(a.cookie,b.cookie)
  const snapshot = JSON.stringify(['players','player_sessions'].flatMap(name=>sqlite.prepare('SELECT * FROM '+name).all()))
  for (const value of [a.data.key,a.cookie.split('=')[1],b.cookie.split('=')[1]]) assert.equal(snapshot.includes(value),false)
  const me = cookie => request('me', undefined, cookie).then(r => r.data)
  assert.deepEqual(await me(a.cookie), profile)
  assert.equal(await me(a.cookie+'; '+b.cookie), null)
  const saved = await request('save',{id:'star-skipper',saved:true},a.cookie)
  assert.deepEqual(saved.data,{...profile,saved:['cow-mobile','star-skipper']})
  assert.deepEqual(await me(b.cookie),saved.data)
  const logout = await request('logout',{},a.cookie)
  assert.match(logout.set,/Max-Age=0/)
  assert.equal(await me(a.cookie),null)
  assert.deepEqual(await me(b.cookie),saved.data)
  const c = await request('login',{key:a.data.key})
  const deletion = await request('delete',{},b.cookie)
  assert.match(deletion.set,/Max-Age=0/)
  assert.equal(await me(c.cookie),null)
  assert.equal((await request('login',{key:a.data.key})).status,401)
  for (const name of ['players','player_sessions']) assert.equal(sqlite.prepare('SELECT count(*) AS n FROM '+name).get().n,0)
})

test('atomic saves preserve concurrent additions, do not duplicate IDs, enforce limit and isolate accounts', async t => {
  const {request} = setup(t)
  const a = await request('profile',{name:'A',saved:[]})
  const b = await request('profile',{name:'A',saved:[]})
  const save = (id,saved=true) => request('save',{id,saved},a.cookie)
  await Promise.all(Array.from({length:100},(_,i)=>save('game-'+i)))
  assert.equal((await save('game-90')).data.saved.length,100)
  assert.equal((await save('overflow')).status,409)
  await save('game-51',false)
  const removed = await save('game-51',false)
  assert.equal(removed.data.saved.length,99)
  assert.equal(removed.data.saved.includes('game-51'),false)
  assert.equal((await save('new-game')).data.saved.length,100)
  assert.deepEqual((await request('me',undefined,b.cookie)).data,{name:'A',saved:[]})
})

test('rejects unsafe origins, unexpected paths, malformed input, oversized bodies and writes as a guest', async t => {
  const {request,sqlite,env} = setup(t)
  for (const path of ['profile','save','login','logout','delete']) {
    for (const Origin of ['', 'null', 'https://orendrix.com','https://oggames.orendrix.com.evil.example']) {
      assert.equal((await request(path,{},'',{headers:{Origin}})).status,403)
    }
    assert.equal((await request(path,{},'',{headers:{'Content-Type':'text/plain'}})).status,415)
    assert.equal((await request(path)).status,405)
  }
  assert.equal((await request('profile',{name:'A'},'',{host:'https://example.net'})).status,404)
  assert.equal((await request('me?key=x')).status,404)
  assert.equal((await request('unknown')).status,404)
  assert.equal((await request('delete',{})).status,401)
  assert.equal((await request('save',{id:'a',saved:true})).status,401)
  for (const input of ['[]','{','null', {name:'<img>'}, {name:' '}, {name:'A'.repeat(33)},
    {name:'A',saved:['../x']}, {name:'A',saved:['bad-id-']}, {name:'A',saved:Array(101).fill('a')},
    {name:'A',ignored:'a'.repeat(8192)}]) assert.equal((await request('profile',input)).status,400)
  env.LIMITER = {limit: async () => ({success:false})}
  assert.equal((await request('profile',{name:'A'})).status,429)
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM players').get().n,0)
})

test('failed login preserves the session, expired sessions cannot read or mutate, invalid saves fail', async t => {
  const {request,sqlite} = setup(t)
  const {cookie} = await request('profile',{name:'B'})
  assert.equal((await request('login',{key:'OG-'+'a'.repeat(43)},cookie)).status,401)
  assert.deepEqual((await request('me',undefined,cookie)).data,{name:'B',saved:[]})
  for (const change of [{id:'A',saved:true},{id:'x',saved:'true'},{id:3,saved:false},{id:'x'.repeat(65),saved:true}]) {
    assert.equal((await request('save',change,cookie)).status,400)
  }
  sqlite.exec('UPDATE player_sessions SET expires=unixepoch()')
  assert.equal((await request('me',undefined,cookie)).data,null)
  assert.equal((await request('save',{id:'a',saved:true},cookie)).status,401)
  await request('delete',{},cookie)
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM players').get().n,1)
})

test('multi-device session limit and safe outage responses', async t => {
  const {request,sqlite} = setup(t)
  const a = await request('profile',{name:'Many'})
  for (let i=0;i<12;i++) assert.equal((await request('login',{key:a.data.key})).status,200)
  assert.equal((await request('me',undefined,a.cookie)).data,null)
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM player_sessions').get().n,12)
  sqlite.exec('DROP TABLE player_sessions')
  const error = await request('login',{key:a.data.key})
  assert.equal(error.status,503)
  assert.doesNotMatch(error.data.error,/sqlite|session|OG-/i)
})
