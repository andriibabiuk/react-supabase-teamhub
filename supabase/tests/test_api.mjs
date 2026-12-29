import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

function readLocalEnv() {
  const output = execSync('npx supabase status -o env', {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  const env = {}
  for (const line of output.split(/\r?\n/)) {
    const match = /^([A-Z0-9_]+)="?(.*?)"?$/.exec(line.trim())
    if (match) env[match[1]] = match[2]
  }
  for (const name of ['API_URL', 'PUBLISHABLE_KEY', 'ANON_KEY', 'SERVICE_ROLE_KEY']) {
    if (!env[name]) throw new Error(`supabase status did not report ${name}. Is the local stack running?`)
  }
  return env
}

const ENV = readLocalEnv()
const API = ENV.API_URL
const FN = `${API}/functions/v1`
const REST = `${API}/rest/v1`
const KEY = ENV.PUBLISHABLE_KEY
const ANON_JWT = ENV.ANON_KEY
const SERVICE_ROLE_JWT = ENV.SERVICE_ROLE_KEY
const PASSWORD = 'password123'
const stamp = Date.now()
const MISSING_ID = '00000000-0000-0000-0000-000000000000'

function readCronSecret() {
  const file = fileURLToPath(new URL('../functions/.env', import.meta.url))
  const fromFile = existsSync(file) ? /^CRON_SECRET=(.*)$/m.exec(readFileSync(file, 'utf8'))?.[1]?.trim() : undefined
  return process.env.CRON_SECRET ?? fromFile ?? 'local-dev-cron-secret'
}
const CRON_SECRET = readCronSecret()

async function assertFunctionsRunning() {
  for (const name of ['teams', 'products', 'purge-deleted-products']) {
    const status = await fetch(`${FN}/${name}`, { headers: { apikey: KEY } }).then(
      (res) => res.status,
      () => null,
    )
    if (status === null || status === 503) {
      console.error('Edge functions are not running: run `npm run functions:serve` in another terminal')
      process.exit(1)
    }
  }
}

await assertFunctionsRunning()

async function login(email) {
  const r = await fetch(`${API}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  })
  const j = await r.json()
  if (!j.access_token) throw new Error(`login failed for ${email}: ${JSON.stringify(j)}`)
  return j.access_token
}

async function createUser(name, metadata = {}) {
  const email = `${name}${stamp}@test.test`
  const r = await fetch(`${API}/auth/v1/admin/users`, {
    method: 'POST',
    headers: { apikey: SERVICE_ROLE_JWT, Authorization: `Bearer ${SERVICE_ROLE_JWT}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: `${name} ${stamp}`, ...metadata } }),
  })
  const j = await r.json()
  if (!j.id) throw new Error(`admin create user failed for ${email}: ${JSON.stringify(j)}`)
  return { id: j.id, token: await login(email) }
}

function createGoogleUsers(users) {
  const values = users.map(({ name, metadata }) => `('${name}${stamp}@test.test', $json$${JSON.stringify({ full_name: `${name} ${stamp}`, ...metadata })}$json$::jsonb)`)
  execSync('npx supabase db query', {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    input: `
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change, email_change_token_new,
        email_change_token_current, phone_change, phone_change_token, reauthentication_token
      )
      select
        '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', u.email,
        extensions.crypt('${PASSWORD}', extensions.gen_salt('bf')), now(),
        '{"provider": "google", "providers": ["google"]}'::jsonb, u.metadata, now(), now(),
        '', '', '', '', '', '', '', ''
      from (values ${values.join(', ')}) as u (email, metadata)`,
    stdio: ['pipe', 'ignore', 'pipe'],
  })
}

async function rest(method, path, { token, body, headers = {} } = {}) {
  const r = await fetch(`${REST}${path}`, {
    method,
    headers: {
      apikey: KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await r.text()
  let json
  try { json = JSON.parse(text) } catch { json = null }
  return { status: r.status, json }
}

async function insertFixtures(products) {
  const r = await rest('POST', '/products', {
    token: SERVICE_ROLE_JWT,
    headers: { apikey: SERVICE_ROLE_JWT },
    body: products,
  })
  if (r.status !== 201) throw new Error(`fixture insert failed: ${r.status} ${JSON.stringify(r.json)}`)
  return Object.fromEntries(r.json.map((p) => [p.title, p.id]))
}

const rows = []
let failures = 0

async function call(method, path, { token, body, rawBody, headers = {} } = {}) {
  const h = { apikey: KEY, ...headers }
  if (token) h.Authorization = token.startsWith('Bearer') || token.startsWith('Basic') ? token : `Bearer ${token}`
  if (body !== undefined || rawBody !== undefined) h['Content-Type'] = 'application/json'
  const r = await fetch(`${FN}${path}`, {
    method,
    headers: h,
    body: rawBody ?? (body !== undefined ? JSON.stringify(body) : undefined),
  })
  const text = await r.text()
  let json
  try { json = JSON.parse(text) } catch { json = null }
  return { status: r.status, json, headers: r.headers }
}

function summarize(res) {
  if (res.json?.error) return `${res.status} ${res.json.error.code}: ${res.json.error.message}`
  const d = res.json?.data
  if (d && Array.isArray(d.items)) return `${res.status} items=${d.items.length} total=${d.total} page=${d.page}/${d.pageSize}`
  if (d && 'removedProducts' in d) return `${res.status} removedProducts=${d.removedProducts} removedImages=${d.removedImages} skippedProducts=${d.skippedProducts}`
  if (d?.members) return `${res.status} ${d.name} members=${d.members.length}`
  if (d?.inviteCode) return `${res.status} team=${d.name}`
  if (d?.status) return `${res.status} "${d.title}" status=${d.status}${d.deletedAt ? ' deletedAt=set' : ''}${d.author ? ` author=${d.author.fullName}` : ''}`
  return `${res.status}`
}

function record(endpoint, kase, expected, actual, pass) {
  if (!pass) failures++
  rows.push([endpoint, kase, expected, actual, pass ? 'PASS' : 'FAIL'])
}

async function t(endpoint, kase, expected, method, path, opts, check) {
  const res = await call(method, path, opts)
  const [expStatus, expCode] = expected.split(' ')
  let pass = String(res.status) === expStatus
  if (pass && expCode) pass = res.json?.error?.code === expCode
  if (pass && check) pass = check(res) === true
  record(endpoint, kase, expected, summarize(res), pass)
  return res
}

async function r(endpoint, kase, expected, method, path, opts, check) {
  const res = await rest(method, path, opts)
  const pass = check(res) === true
  const actual = res.json?.code ? `${res.status} ${res.json.code}: ${res.json.message}` : `${res.status}`
  record(endpoint, kase, expected, actual, pass)
  return res
}

const UNSUPPORTED_TEXT = { 'null byte': 'a\u0000b', 'lone high surrogate': 'a\ud83d', 'lone low surrogate': '\ude00b' }
const isUnsupportedText = (res) => res.json.error.message === 'Text contains characters that are not supported'
const isPermissionDenied = (res) => [401, 403].includes(res.status) && res.json?.code === '42501'
const daysAgo = (n) => new Date(Date.now() - n * 864e5)
const day = (n) => daysAgo(n).toISOString().slice(0, 10)
const list = (query = '') => `/products${query ? `?${query}` : ''}`
const search = (text) => list(`search=${encodeURIComponent(text)}`)
const updatedAt = async (id) => (await call('GET', `/products/${id}`, { token: alice.token })).json.data.updatedAt
const total = (n) => (res) => res.json.data.total === n

const alice = await createUser('alice')
const adam = await createUser('adam')
const bella = await createUser('bella')
const joiner = await createUser('joiner')
const loner = await createUser('loner')
const guesser = await createUser('guesser')

await t('GET /products', 'missing token', '401 UNAUTHORIZED', 'GET', '/products')
await t('GET /products', 'non-Bearer scheme', '401 UNAUTHORIZED', 'GET', '/products', { token: 'Basic abc' })
await t('GET /products', 'garbage token', '401 UNAUTHORIZED', 'GET', '/products', { token: 'not.a.jwt' })
await t('GET /products', 'anon key as Bearer', '401 UNAUTHORIZED', 'GET', '/products', { token: ANON_JWT })
await t('POST /teams/memberships', 'missing token', '401 UNAUTHORIZED', 'POST', '/teams/memberships', { body: { inviteCode: 'ABCDEFGH' } })
await t('GET /teams/me', 'missing token', '401 UNAUTHORIZED', 'GET', '/teams/me')
await t('GET /products/unknown/x', 'unknown route', '404 NOT_FOUND', 'GET', '/products/x/y/z', { token: alice.token })
await t('GET /products', 'CORS header on response', '200', 'GET', '/products', { token: alice.token }, (res) => res.headers.get('access-control-allow-origin') === '*')

await t('GET /teams/me', 'user without team', '404 NO_TEAM', 'GET', '/teams/me', { token: loner.token })
await t('POST /teams', 'empty name', '400 VALIDATION_ERROR', 'POST', '/teams', { token: alice.token, body: { name: '   ' } })
await t('POST /teams', 'missing name', '400 VALIDATION_ERROR', 'POST', '/teams', { token: alice.token, body: {} })
await t('POST /teams', 'invalid JSON', '400 INVALID_JSON', 'POST', '/teams', { token: alice.token, rawBody: '{oops' })
await t('POST /teams', 'unknown field', '400 VALIDATION_ERROR', 'POST', '/teams', { token: alice.token, body: { name: 'X', inviteCode: 'AAAAAAAA' } })
await t('POST /teams', 'name > 100 chars', '400 VALIDATION_ERROR', 'POST', '/teams', { token: alice.token, body: { name: 'x'.repeat(101) } })
const alphaName = `Alpha ${stamp}`
const betaName = `Beta ${stamp}`
const alphaRes = await t('POST /teams', 'happy path (Alice)', '201', 'POST', '/teams', { token: alice.token, body: { name: `  ${alphaName}  ` } }, (res) => res.json.data.name === alphaName && /^[A-HJ-NP-Z2-9]{8}$/.test(res.json.data.inviteCode))
const betaRes = await t('POST /teams', 'happy path (Bella)', '201', 'POST', '/teams', { token: bella.token, body: { name: betaName } })
const ALPHA = alphaRes.json?.data?.id
const BETA = betaRes.json?.data?.id
const alphaCode = alphaRes.json?.data?.inviteCode
const betaCode = betaRes.json?.data?.inviteCode
if (!ALPHA || !BETA) throw new Error('could not create the test teams')

await t('POST /teams', 'already in a team', '400 BUSINESS_RULE_VIOLATION', 'POST', '/teams', { token: alice.token, body: { name: 'Another' } })
await t('POST /teams/memberships', 'Adam joins Alpha', '201', 'POST', '/teams/memberships', { token: adam.token, body: { inviteCode: alphaCode } }, (res) => res.json.data.id === ALPHA)
await t('GET /teams/me', 'Alice sees team and members', '200', 'GET', '/teams/me', { token: alice.token }, (res) => res.json.data.id === ALPHA && res.json.data.inviteCode === alphaCode && res.json.data.members.length === 2)
await t('POST /teams/memberships', 'unknown code', '400 BUSINESS_RULE_VIOLATION', 'POST', '/teams/memberships', { token: joiner.token, body: { inviteCode: 'ZZZZZZZZ' } }, (res) => res.json.error.message === 'Invalid invite code')
await t('POST /teams/memberships', 'malformed code', '400 BUSINESS_RULE_VIOLATION', 'POST', '/teams/memberships', { token: joiner.token, body: { inviteCode: '0O1I' } }, (res) => res.json.error.message === 'Invalid invite code')
await t('POST /teams/memberships', 'code > 32 chars', '400 VALIDATION_ERROR', 'POST', '/teams/memberships', { token: joiner.token, body: { inviteCode: 'A'.repeat(33) } })
for (const [kase, text] of Object.entries(UNSUPPORTED_TEXT)) {
  await t('POST /teams/memberships', `${kase} in inviteCode`, '400 VALIDATION_ERROR', 'POST', '/teams/memberships', { token: joiner.token, body: { inviteCode: text } }, isUnsupportedText)
  await t('POST /teams', `${kase} in name`, '400 VALIDATION_ERROR', 'POST', '/teams', { token: joiner.token, body: { name: text } }, isUnsupportedText)
}
await t('POST /teams/memberships', 'missing inviteCode', '400 VALIDATION_ERROR', 'POST', '/teams/memberships', { token: joiner.token, body: {} })
const tooManyAttempts = (res) => /^Too many failed attempts\. Try again in 1[45] minutes\.$/.test(res.json.error.message)
for (let attempt = 1; attempt <= 5; attempt++) {
  await t('POST /teams/memberships', `failed attempt ${attempt} of 5`, '400 BUSINESS_RULE_VIOLATION', 'POST', '/teams/memberships', { token: guesser.token, body: { inviteCode: 'ZZZZZZZZ' } }, (res) => res.json.error.message === 'Invalid invite code')
}
await t('POST /teams/memberships', 'over the limit, valid code', '429 TOO_MANY_ATTEMPTS', 'POST', '/teams/memberships', { token: guesser.token, body: { inviteCode: alphaCode } }, tooManyAttempts)
await t('POST /teams/memberships', 'another user is not limited', '400 BUSINESS_RULE_VIOLATION', 'POST', '/teams/memberships', { token: loner.token, body: { inviteCode: 'ZZZZZZZZ' } }, (res) => res.json.error.message === 'Invalid invite code')
for (let attempt = 2; attempt <= 5; attempt++) {
  await r('PostgREST rpc', `join_team failed attempt ${attempt} of 5, result cast`, '200, empty', 'POST', '/rpc/join_team?select=name::int', { token: loner.token, body: { p_invite_code: 'ZZZZZZZZ' } }, (res) => res.status === 200 && !res.json?.name)
}
await t('POST /teams/memberships', 'direct RPC failures count too', '429 TOO_MANY_ATTEMPTS', 'POST', '/teams/memberships', { token: loner.token, body: { inviteCode: alphaCode } }, tooManyAttempts)
await r('PostgREST select', 'team_join_attempts', '42501 permission denied', 'GET', '/team_join_attempts', { token: loner.token }, isPermissionDenied)
await r('PostgREST delete', 'team_join_attempts', '42501 permission denied', 'DELETE', `/team_join_attempts?user_id=eq.${loner.id}`, { token: loner.token }, isPermissionDenied)

const GOOGLE_AVATAR = 'https://lh3.googleusercontent.com/a/ACg8ocKexample_Avatar-123=s96-c'
const checkAvatar = (name, kase, token, expected) =>
  r('Sign-up metadata', kase, expected ? '200, avatar kept' : '200, avatar null', 'GET', '/profiles?select=full_name,avatar_url', { token }, (res) => res.status === 200 && res.json.length === 1 && res.json[0].avatar_url === expected && res.json[0].full_name === `${name} ${stamp}`)
const googleUsers = [
  { name: 'google', kase: 'Google: avatar_url and picture', metadata: { avatar_url: GOOGLE_AVATAR, picture: GOOGLE_AVATAR }, expected: GOOGLE_AVATAR },
  { name: 'picture', kase: 'Google: picture only', metadata: { picture: GOOGLE_AVATAR }, expected: GOOGLE_AVATAR },
  { name: 'longavatar', kase: 'Google: avatar_url > 2048 chars', metadata: { avatar_url: `https://example.com/${'a'.repeat(2048)}` }, expected: null },
  { name: 'httpavatar', kase: 'Google: http avatar_url', metadata: { avatar_url: 'http://example.com/a.png' }, expected: null },
  { name: 'dataavatar', kase: 'Google: data: avatar_url', metadata: { avatar_url: 'data:image/png;base64,AAAA' }, expected: null },
]
createGoogleUsers(googleUsers)
for (const { name, kase, expected } of googleUsers) {
  await checkAvatar(name, kase, await login(`${name}${stamp}@test.test`), expected)
}
const emailUser = await createUser('emailavatar', { avatar_url: GOOGLE_AVATAR, picture: GOOGLE_AVATAR, provider: 'google' })
await checkAvatar('emailavatar', 'email: https avatar_url', emailUser.token, null)
for (const [kase, avatarUrl] of [
  ['oversized avatar_url', `https://example.com/${'a'.repeat(2048)}`],
  ['http avatar_url', 'http://example.com/a.png'],
  ['valid https avatar_url', GOOGLE_AVATAR],
]) {
  await r('PostgREST update', `sets ${kase}`, '42501 permission denied', 'PATCH', `/profiles?id=eq.${loner.id}`, { token: loner.token, body: { avatar_url: avatarUrl } }, isPermissionDenied)
}
await r('PostgREST update', 'sets own full_name', '200', 'PATCH', `/profiles?id=eq.${loner.id}&select=full_name`, { token: loner.token, body: { full_name: 'Loner Renamed' } }, (res) => res.status === 200 && res.json[0]?.full_name === 'Loner Renamed')
await t('POST /teams/memberships', 'happy path (lowercase, spaces)', '201', 'POST', '/teams/memberships', { token: joiner.token, body: { inviteCode: ` ${betaCode.toLowerCase()} ` } }, (res) => res.json.data.id === BETA)
await t('POST /teams/memberships', 'already in a team', '400 BUSINESS_RULE_VIOLATION', 'POST', '/teams/memberships', { token: joiner.token, body: { inviteCode: alphaCode } })
await t('POST /teams/memberships', 'name in body (no op switching)', '400 VALIDATION_ERROR', 'POST', '/teams/memberships', { token: loner.token, body: { name: 'X' } })
await t('POST /teams/create', 'old route removed', '404 NOT_FOUND', 'POST', '/teams/create', { token: loner.token, body: { name: 'X' } })
await t('POST /teams/join', 'old route removed', '404 NOT_FOUND', 'POST', '/teams/join', { token: loner.token, body: { inviteCode: alphaCode } })

const fixtures = await insertFixtures([
  { team_id: ALPHA, created_by: alice.id, title: 'Ergonomic Chair', description: 'Adjustable lumbar support', status: 'draft', created_at: daysAgo(10).toISOString() },
  { team_id: ALPHA, created_by: adam.id, title: 'Standing Desk', description: 'Electric height adjustment', status: 'active', created_at: daysAgo(6).toISOString() },
  { team_id: ALPHA, created_by: alice.id, title: 'Mechanical Keyboard', description: 'Hot-swappable switches', status: 'draft', created_at: daysAgo(3).toISOString() },
  { team_id: ALPHA, created_by: adam.id, title: 'Old Lamp', description: 'Brass desk lamp', status: 'deleted', created_at: daysAgo(2).toISOString() },
  { team_id: BETA, created_by: bella.id, title: 'Coffee Grinder', description: 'Burr grinder for espresso', status: 'draft', created_at: daysAgo(1).toISOString() },
])
const P_CHAIR = fixtures['Ergonomic Chair']
const P_DESK = fixtures['Standing Desk']
const P_KEYBOARD = fixtures['Mechanical Keyboard']
const P_LAMP = fixtures['Old Lamp']
const P_GRINDER = fixtures['Coffee Grinder']

await t('GET /products', 'joiner sees only Beta products', '200', 'GET', '/products', { token: joiner.token }, (res) => res.json.data.total === 1 && res.json.data.items[0].id === P_GRINDER)
await t('GET /products', 'default (excludes deleted)', '200', 'GET', '/products', { token: alice.token }, (res) => res.json.data.total === 3 && res.json.data.items.every((p) => p.status !== 'deleted' && p.teamId === ALPHA) && res.json.data.pageSize === 10)
await t('GET /products', 'author embedded', '200', 'GET', '/products', { token: alice.token }, (res) => res.json.data.items.every((p) => p.author?.fullName))
await t('GET /products', 'ordered by createdAt desc', '200', 'GET', '/products', { token: alice.token }, (res) => res.json.data.items.map((p) => p.id).join() === [P_KEYBOARD, P_DESK, P_CHAIR].join())
await t('GET /products', 'status=deleted', '200', 'GET', list('status=deleted'), { token: alice.token }, (res) => res.json.data.total === 1 && res.json.data.items[0].id === P_LAMP)
await t('GET /products', 'status=draft', '200', 'GET', list('status=draft'), { token: alice.token }, total(2))
await t('GET /products', 'status=active', '200', 'GET', list('status=active'), { token: alice.token }, (res) => res.json.data.total === 1 && res.json.data.items[0].id === P_DESK)
await t('GET /products', 'page=2&pageSize=1', '200', 'GET', list('page=2&pageSize=1'), { token: alice.token }, (res) => res.json.data.items.length === 1 && res.json.data.items[0].id === P_DESK && res.json.data.total === 3)
await t('GET /products', 'page past the end', '200', 'GET', list('page=99'), { token: alice.token }, (res) => res.json.data.items.length === 0 && res.json.data.total === 3)
await t('GET /products', 'search=chair', '200', 'GET', search('chair'), { token: alice.token }, (res) => res.json.data.total === 1 && res.json.data.items[0].id === P_CHAIR)
await t('GET /products', 'search prefix "chai"', '200', 'GET', search('chai'), { token: alice.token }, (res) => res.json.data.total === 1 && res.json.data.items[0].id === P_CHAIR)
await t('GET /products', 'search prefix "ERGO" (case-insensitive)', '200', 'GET', search('ERGO'), { token: alice.token }, total(1))
await t('GET /products', 'search prefix in description "lumb"', '200', 'GET', search('lumb'), { token: alice.token }, total(1))
await t('GET /products', 'search websearch OR "keyb or chai"', '200', 'GET', search('keyb or chai'), { token: alice.token }, total(2))
await t('GET /products', 'search websearch AND "desk height"', '200', 'GET', search('desk height'), { token: alice.token }, (res) => res.json.data.total === 1 && res.json.data.items[0].id === P_DESK)
await t('GET /products', 'search websearch negation "desk -stand"', '200', 'GET', search('desk -stand'), { token: alice.token }, total(0))
await t('GET /products', 'search websearch phrase "\\"mechanical keyb\\""', '200', 'GET', search('"mechanical keyb"'), { token: alice.token }, (res) => res.json.data.total === 1 && res.json.data.items[0].id === P_KEYBOARD)
await t('GET /products', 'search phrase in wrong order', '200', 'GET', search('"keyboard mechanical"'), { token: alice.token }, total(0))
await t('GET /products', 'search quotes and operators only', '200', 'GET', search('" \' & | ! :*'), { token: alice.token }, total(0))
await t('GET /products', 'search Beta title as Alice', '200', 'GET', search('espresso'), { token: alice.token }, total(0))
await t('GET /products', 'search status=deleted + "lamp"', '200', 'GET', list(`status=deleted&search=lamp`), { token: alice.token }, total(1))
await t('GET /products', 'createdBy=Alice', '200', 'GET', list(`createdBy=${alice.id}`), { token: alice.token }, (res) => res.json.data.total === 2 && res.json.data.items.every((p) => p.createdBy === alice.id))
await t('GET /products', 'createdFrom (last 4 days)', '200', 'GET', list(`createdFrom=${day(4)}`), { token: alice.token }, (res) => res.json.data.total === 1 && res.json.data.items[0].id === P_KEYBOARD)
await t('GET /products', 'createdTo (date, inclusive)', '200', 'GET', list(`createdTo=${day(6)}`), { token: alice.token }, total(2))
await t('GET /products', 'createdFrom+createdTo datetime', '200', 'GET', list(`createdFrom=${encodeURIComponent(daysAgo(11).toISOString())}&createdTo=${encodeURIComponent(daysAgo(9).toISOString())}`), { token: alice.token }, (res) => res.json.data.total === 1 && res.json.data.items[0].id === P_CHAIR)
await t('GET /products', 'createdFrom > createdTo', '400 VALIDATION_ERROR', 'GET', list(`createdFrom=${day(1)}&createdTo=${day(5)}`), { token: alice.token })
await t('GET /products', 'pageSize=51', '400 VALIDATION_ERROR', 'GET', list('pageSize=51'), { token: alice.token })
await t('GET /products', 'page=0', '400 VALIDATION_ERROR', 'GET', list('page=0'), { token: alice.token })
await t('GET /products', 'status=bogus', '400 VALIDATION_ERROR', 'GET', list('status=bogus'), { token: alice.token })
await t('GET /products', 'createdBy not a uuid', '400 VALIDATION_ERROR', 'GET', list('createdBy=abc'), { token: alice.token })
await t('GET /products', 'createdFrom not a date', '400 VALIDATION_ERROR', 'GET', list('createdFrom=yesterday'), { token: alice.token })
await t('GET /products', 'Bella sees only Beta', '200', 'GET', '/products', { token: bella.token }, (res) => res.json.data.total === 1 && res.json.data.items.every((p) => p.teamId === BETA))
await t('GET /products', 'user without team', '200', 'GET', '/products', { token: loner.token }, total(0))

await insertFixtures([
  { team_id: BETA, title: 'Boundary previous day', created_at: '2026-01-14T21:59:59.999999Z' },
  { team_id: BETA, title: 'Boundary first moment', created_at: '2026-01-14T22:00:00Z' },
  { team_id: BETA, title: 'Boundary last moment', created_at: '2026-01-15T21:59:59.999999Z' },
  { team_id: BETA, title: 'Boundary next day', created_at: '2026-01-15T22:00:00Z' },
])
const createdBetween = (from, to) => list(`createdFrom=${encodeURIComponent(from)}&createdTo=${encodeURIComponent(to)}`)
const titles = (...expected) => (res) => res.json.data.items.map((p) => p.title).join('|') === expected.join('|')
await t('GET /products', 'local day +02:00 includes both edges', '200', 'GET', createdBetween('2026-01-15T00:00:00.000+02:00', '2026-01-15T23:59:59.999999+02:00'), { token: bella.token }, titles('Boundary last moment', 'Boundary first moment'))
await t('GET /products', 'previous local day +02:00', '200', 'GET', createdBetween('2026-01-14T00:00:00.000+02:00', '2026-01-14T23:59:59.999999+02:00'), { token: bella.token }, titles('Boundary previous day'))
await t('GET /products', 'next local day +02:00', '200', 'GET', createdBetween('2026-01-16T00:00:00.000+02:00', '2026-01-16T23:59:59.999999+02:00'), { token: bella.token }, titles('Boundary next day'))
await t('GET /products', 'local day -08:00', '200', 'GET', createdBetween('2026-01-14T00:00:00.000-08:00', '2026-01-14T23:59:59.999999-08:00'), { token: bella.token }, titles('Boundary first moment', 'Boundary previous day'))
await t('GET /products', 'date-only range is a UTC day', '200', 'GET', createdBetween('2026-01-15', '2026-01-15'), { token: bella.token }, titles('Boundary next day', 'Boundary last moment'))

await insertFixtures([
  { team_id: BETA, created_by: bella.id, title: 'Wi-Fi Router', status: 'active', created_at: '2026-02-03T12:00:00Z' },
  { team_id: BETA, created_by: joiner.id, title: 'Wi-Fi Extender', status: 'draft', created_at: '2026-02-02T12:00:00Z' },
  { team_id: BETA, created_by: bella.id, title: 'USB-C Cable', status: 'draft', created_at: '2026-02-01T12:00:00Z' },
  { team_id: BETA, created_by: bella.id, title: 'Cotton T-Shirt', status: 'draft', created_at: '2026-01-31T12:00:00Z' },
])
for (const [text, ...expected] of [
  ['wi-fi', 'Wi-Fi Router', 'Wi-Fi Extender'],
  ['Wi-Fi', 'Wi-Fi Router', 'Wi-Fi Extender'],
  ['wi-f', 'Wi-Fi Router', 'Wi-Fi Extender'],
  ['wi', 'Wi-Fi Router', 'Wi-Fi Extender'],
  ['fi', 'Wi-Fi Router', 'Wi-Fi Extender', 'Boundary first moment'],
  ['wi-fi rout', 'Wi-Fi Router'],
  ['"wi-fi rout"', 'Wi-Fi Router'],
  ['wi-fi -router', 'Wi-Fi Extender'],
  ['usb-c or t-shirt', 'USB-C Cable', 'Cotton T-Shirt'],
  ['usb-c', 'USB-C Cable'],
  ['t-shirt', 'Cotton T-Shirt'],
  ['cable -usb-c'],
  ['bluetooth'],
  ["':&!("],
  ['\\'],
  ['🙂'],
]) {
  await t('GET /products', `search ${text}`, '200', 'GET', search(text), { token: bella.token }, (res) => titles(...expected)(res) && res.json.data.total === expected.length)
}
await t('GET /products', 'search with status and author', '200', 'GET', list(`search=wi-fi&status=draft&createdBy=${joiner.id}`), { token: bella.token }, titles('Wi-Fi Extender'))
await t('GET /products', 'search with a date range', '200', 'GET', list('search=wi-fi&createdFrom=2026-02-03&createdTo=2026-02-03'), { token: bella.token }, titles('Wi-Fi Router'))
await t('GET /products', 'search page 2 keeps the total', '200', 'GET', list('search=wi-fi&page=2&pageSize=1'), { token: bella.token }, (res) => titles('Wi-Fi Extender')(res) && res.json.data.total === 2)
await t('GET /products', 'search page past the end', '200', 'GET', list('search=wi-fi&page=9'), { token: bella.token }, (res) => titles()(res) && res.json.data.total === 2)
await t('GET /products', 'search Beta hyphenated title as Alice', '200', 'GET', search('wi-fi'), { token: alice.token }, total(0))
await r('PostgREST rpc', 'search_products hides other team rows', '200, empty', 'POST', '/rpc/search_products', { token: alice.token, body: { p_search: 'wi-fi' } }, (res) => res.status === 200 && res.json.length === 0)
await r('PostgREST rpc', 'search_products as anon', '42501 permission denied', 'POST', '/rpc/search_products', { token: ANON_JWT, body: { p_search: 'wi-fi' } }, isPermissionDenied)

await t('GET /products/:id', 'own product', '200', 'GET', `/products/${P_CHAIR}`, { token: alice.token }, (res) => res.json.data.author.id === alice.id)
await t('GET /products/:id', 'own soft-deleted product', '200', 'GET', `/products/${P_LAMP}`, { token: alice.token }, (res) => res.json.data.status === 'deleted' && Boolean(res.json.data.deletedAt))
await t('GET /products/:id', 'other team product', '404 NOT_FOUND', 'GET', `/products/${P_GRINDER}`, { token: alice.token })
await t('GET /products/:id', 'non-existent id', '404 NOT_FOUND', 'GET', `/products/${MISSING_ID}`, { token: alice.token })
await t('GET /products/:id', 'invalid id', '400 VALIDATION_ERROR', 'GET', '/products/not-a-uuid', { token: alice.token })

const created = await t('POST /products', 'happy path (no image -> imageUrl null)', '201', 'POST', '/products', { token: alice.token, body: { title: '  Desk Organizer  ', description: 'Bamboo tray' } }, (res) => res.json.data.title === 'Desk Organizer' && res.json.data.status === 'draft' && res.json.data.createdBy === alice.id && res.json.data.teamId === ALPHA && res.json.data.imageUrl === null && 'imagePath' in res.json.data && Math.abs(Date.parse(res.json.data.createdAt) - Date.now()) < 60_000)
const newId = created.json?.data?.id
await t('POST /products', 'empty description -> null', '201', 'POST', '/products', { token: alice.token, body: { title: 'Blank description', description: '' } }, (res) => res.json.data.description === null)
await t('POST /products', 'whitespace description -> null', '201', 'POST', '/products', { token: alice.token, body: { title: 'Spaces description', description: '   \n  ' } }, (res) => res.json.data.description === null)
await t('POST /products', 'description trimmed', '201', 'POST', '/products', { token: alice.token, body: { title: 'Trimmed description', description: '  text  ' } }, (res) => res.json.data.description === 'text')
for (const [kase, text] of Object.entries(UNSUPPORTED_TEXT)) {
  await t('POST /products', `${kase} in title`, '400 VALIDATION_ERROR', 'POST', '/products', { token: alice.token, body: { title: text } }, isUnsupportedText)
  await t('POST /products', `${kase} in description`, '400 VALIDATION_ERROR', 'POST', '/products', { token: alice.token, body: { title: 'x', description: text } }, isUnsupportedText)
}
await t('GET /products', 'null byte in search', '400 VALIDATION_ERROR', 'GET', search(UNSUPPORTED_TEXT['null byte']), { token: alice.token }, isUnsupportedText)
await t('GET /products', 'lone surrogate bytes in search', '200', 'GET', list('search=zz%ED%A0%BD'), { token: alice.token }, total(0))
{
  const title = 'Їжак 🦔 👩‍👩‍👧 🇺🇦 é 漢字 \ufffd'
  await t('POST /products', 'emoji and other Unicode in title', '201', 'POST', '/products', { token: alice.token, body: { title, description: title } }, (res) => res.json.data.title === title && res.json.data.description === title)
}
await t('POST /products', 'description > 5000 chars', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice.token, body: { title: 'x', description: 'x'.repeat(5001) } })

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new TextEncoder().encode(String(stamp))])
const uploadedPaths = []
async function upload(path, contentType, token = alice.token) {
  const res = await fetch(`${API}/storage/v1/object/product-images/${path}`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${token}`, 'Content-Type': contentType },
    body: PNG,
  })
  if (res.ok) uploadedPaths.push(path)
  return res
}
for (const name of ['organizer.png', 'lamp.png']) {
  const up = await upload(`${ALPHA}/${name}`, 'image/png')
  if (!up.ok) throw new Error(`upload failed: ${up.status} ${await up.text()}`)
}
{
  const gif = await upload(`${ALPHA}/animated.gif`, 'image/gif')
  record('Storage upload', 'image/gif rejected by bucket', 'not 2xx', `${gif.status}`, !gif.ok)
  const jpeg = await upload(`${ALPHA}/photo.jpg`, 'image/jpeg')
  record('Storage upload', 'image/jpeg accepted by bucket', '200', `${jpeg.status}`, jpeg.ok)
  const otherTeam = await upload(`${BETA}/intruder.png`, 'image/png')
  record('Storage upload', 'other team folder rejected', 'not 2xx', `${otherTeam.status}`, !otherTeam.ok)
}

const SIGNED_PREFIX = `${API}/storage/v1/object/sign/product-images/${ALPHA}/`
const withImage = await t('POST /products', 'with own imagePath -> imageUrl', '201', 'POST', '/products', { token: alice.token, body: { title: 'Image product one', imagePath: `${ALPHA}/organizer.png` } }, (res) => res.json.data.imagePath === `${ALPHA}/organizer.png` && res.json.data.imageUrl?.startsWith(SIGNED_PREFIX))
const imageId = withImage.json?.data?.id
await t('POST /products', 'second image product', '201', 'POST', '/products', { token: alice.token, body: { title: 'Image product two', imagePath: `${ALPHA}/lamp.png` } }, (res) => res.json.data.imageUrl?.startsWith(SIGNED_PREFIX))
await t('POST /products', 'imagePath to missing file -> imageUrl null', '201', 'POST', '/products', { token: alice.token, body: { title: 'Image product missing', imagePath: `${ALPHA}/missing.webp` } }, (res) => res.json.data.imagePath === `${ALPHA}/missing.webp` && res.json.data.imageUrl === null)
await t('POST /products', 'imagePath .jpeg accepted', '201', 'POST', '/products', { token: alice.token, body: { title: 'Jpeg path', imagePath: `${ALPHA}/photo.JPEG` } })
{
  const url = withImage.json?.data?.imageUrl
  const res = url ? await fetch(url) : null
  const bytes = res ? new Uint8Array(await res.arrayBuffer()) : new Uint8Array()
  const same = bytes.length === PNG.length && bytes.every((b, i) => b === PNG[i])
  const token = url ? new URL(url).searchParams.get('token') : null
  const payload = token ? JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()) : {}
  const ttl = payload.exp - payload.iat
  record('GET imageUrl (signed)', 'open URL without auth; bytes match; TTL', '200, same bytes, 3600s', `${res?.status} sameBytes=${same} ttl=${ttl}s`, res?.status === 200 && same && ttl === 3600)
}
await t('GET /products/:id', 'imageUrl on single product', '200', 'GET', `/products/${imageId}`, { token: alice.token }, (res) => res.json.data.imageUrl?.startsWith(SIGNED_PREFIX))
await t('GET /products', 'list: imageUrl per item (batch)', '200', 'GET', list(`search=${encodeURIComponent('image product')}&status=draft`), { token: alice.token }, (res) => {
  const byTitle = Object.fromEntries(res.json.data.items.map((p) => [p.title, p]))
  return res.json.data.total === 3
    && byTitle['Image product one'].imageUrl?.includes('organizer.png')
    && byTitle['Image product two'].imageUrl?.includes('lamp.png')
    && byTitle['Image product missing'].imageUrl === null
})
await t('GET /products', 'list: items without image have imageUrl null', '200', 'GET', list('status=active'), { token: alice.token }, (res) => res.json.data.items.every((p) => p.imagePath === null && p.imageUrl === null))
await t('POST /products', 'imagePath in other team folder', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice.token, body: { title: 'x', imagePath: `${BETA}/x.png` } }, (res) => res.json.error.message.includes('team folder'))
await t('POST /products', 'imagePath .gif', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice.token, body: { title: 'x', imagePath: `${ALPHA}/x.gif` } })
await t('POST /products', 'imagePath without extension', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice.token, body: { title: 'x', imagePath: `${ALPHA}/x` } })
await t('POST /products', 'imagePath without team folder', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice.token, body: { title: 'x', imagePath: 'x.png' } })
await t('POST /products', 'imagePath nested folder', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice.token, body: { title: 'x', imagePath: `${ALPHA}/a/x.png` } })
await t('POST /products', 'imagePath with ..', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice.token, body: { title: 'x', imagePath: `${ALPHA}/../x.png` } })
await t('POST /products', 'imagePath empty string', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice.token, body: { title: 'x', imagePath: '' } })
await t('POST /products', 'status=active in body', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice.token, body: { title: 'x', status: 'active' } })
await t('POST /products', 'teamId in body', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice.token, body: { title: 'x', teamId: BETA } })
await t('POST /products', 'createdAt in body', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice.token, body: { title: 'x', createdAt: daysAgo(30).toISOString() } })
await t('POST /products', 'empty title', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice.token, body: { title: '  ' } })
await t('POST /products', 'title > 200 chars', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice.token, body: { title: 'x'.repeat(201) } })
await t('POST /products', 'title wrong type', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice.token, body: { title: 42 } })
await t('POST /products', 'invalid JSON', '400 INVALID_JSON', 'POST', '/products', { token: alice.token, rawBody: 'nope' })
await t('POST /products', 'user without team', '403 NO_TEAM', 'POST', '/products', { token: loner.token, body: { title: 'x' } })

await t('PATCH /products/:id', 'edit own draft', '200', 'PATCH', `/products/${newId}`, { token: alice.token, body: { updatedAt: await updatedAt(newId), title: 'Desk Organizer v2', description: null } }, (res) => res.json.data.title === 'Desk Organizer v2' && res.json.data.description === null)
await t('PATCH /products/:id', 'whitespace description -> null', '200', 'PATCH', `/products/${newId}`, { token: alice.token, body: { updatedAt: await updatedAt(newId), description: '   ' } }, (res) => res.json.data.description === null)
await t('PATCH /products/:id', 'set imagePath -> imageUrl', '200', 'PATCH', `/products/${newId}`, { token: alice.token, body: { updatedAt: await updatedAt(newId), imagePath: `${ALPHA}/lamp.png` } }, (res) => res.json.data.imageUrl?.includes('lamp.png'))
await t('PATCH /products/:id', 'clear imagePath -> imageUrl null', '200', 'PATCH', `/products/${newId}`, { token: alice.token, body: { updatedAt: await updatedAt(newId), imagePath: null } }, (res) => res.json.data.imagePath === null && res.json.data.imageUrl === null)
await t('PATCH /products/:id', 'imagePath .gif', '400 VALIDATION_ERROR', 'PATCH', `/products/${newId}`, { token: alice.token, body: { updatedAt: await updatedAt(newId), imagePath: `${ALPHA}/x.gif` } })
await t('PATCH /products/:id', 'teammate edits draft', '200', 'PATCH', `/products/${newId}`, { token: adam.token, body: { updatedAt: await updatedAt(newId), description: 'Edited by Adam' } }, (res) => res.json.data.createdBy === alice.id && res.json.data.description === 'Edited by Adam')
await t('PATCH /products/:id', 'empty body', '400 VALIDATION_ERROR', 'PATCH', `/products/${newId}`, { token: alice.token, body: {} })
await t('PATCH /products/:id', 'status in body', '400 VALIDATION_ERROR', 'PATCH', `/products/${newId}`, { token: alice.token, body: { updatedAt: await updatedAt(newId), status: 'active' } })
await t('PATCH /products/:id', 'imagePath other team', '400 VALIDATION_ERROR', 'PATCH', `/products/${newId}`, { token: alice.token, body: { updatedAt: await updatedAt(newId), imagePath: `${BETA}/x.png` } })
{
  const img = (name) => `${ALPHA}/patch-${stamp}-${name}.png`
  for (const name of ['first', 'second', 'shared', 'shared-deleted']) {
    const up = await upload(img(name), 'image/png')
    if (!up.ok) throw new Error(`upload failed: ${up.status} ${await up.text()}`)
  }
  const createWithImage = async (title, name) => (await call('POST', '/products', { token: alice.token, body: { title, imagePath: name ? img(name) : null } })).json.data.id
  const imageState = async (names) => JSON.stringify(Object.fromEntries(await Promise.all(names.map(async (name) => [name, await imageExists(img(name))]))))
  const recordImages = async (kase, expected) => {
    const actual = await imageState(Object.keys(expected))
    record('Storage after PATCH', kase, JSON.stringify(expected), actual, actual === JSON.stringify(expected))
  }

  const replaced = await createWithImage('Patch replace image', 'first')
  await t('PATCH /products/:id', 'edit title keeps image', '200', 'PATCH', `/products/${replaced}`, { token: alice.token, body: { updatedAt: await updatedAt(replaced), title: 'Patch replace image v2' } }, (res) => res.json.data.imagePath === img('first'))
  await recordImages('title edit keeps file', { first: true })
  await t('PATCH /products/:id', 'replace imagePath', '200', 'PATCH', `/products/${replaced}`, { token: alice.token, body: { updatedAt: await updatedAt(replaced), imagePath: img('second') } }, (res) => res.json.data.imagePath === img('second') && res.json.data.imageUrl?.includes('patch-'))
  await recordImages('replace removes old file', { first: false, second: true })
  await t('PATCH /products/:id', 'clear imagePath', '200', 'PATCH', `/products/${replaced}`, { token: alice.token, body: { updatedAt: await updatedAt(replaced), imagePath: null } }, (res) => res.json.data.imagePath === null)
  await recordImages('clear removes file', { second: false })

  const sharedA = await createWithImage('Patch shared A', 'shared')
  await createWithImage('Patch shared B', 'shared')
  await t('PATCH /products/:id', 'clear imagePath shared with draft', '200', 'PATCH', `/products/${sharedA}`, { token: alice.token, body: { updatedAt: await updatedAt(sharedA), imagePath: null } }, (res) => res.json.data.imagePath === null)
  await recordImages('file shared with draft kept', { shared: true })

  const deletedOwner = await createWithImage('Patch shared deleted owner', 'shared-deleted')
  await call('DELETE', `/products/${deletedOwner}`, { token: alice.token })
  const sharedC = await createWithImage('Patch shared C', 'shared-deleted')
  await t('PATCH /products/:id', 'clear imagePath shared with deleted product', '200', 'PATCH', `/products/${sharedC}`, { token: alice.token, body: { updatedAt: await updatedAt(sharedC), imagePath: null } }, (res) => res.json.data.imagePath === null)
  await recordImages('file shared with deleted product kept', { 'shared-deleted': true })

  const missing = await createWithImage('Patch missing file', 'never-uploaded')
  await t('PATCH /products/:id', 'clear imagePath, file already missing', '200', 'PATCH', `/products/${missing}`, { token: alice.token, body: { updatedAt: await updatedAt(missing), imagePath: null } }, (res) => res.json.data.imagePath === null)
}

{
  const img = (name) => `${ALPHA}/guard-${stamp}-${name}.png`
  const storage = (method, path, { token = adam.token, body, headers = {} } = {}) => fetch(`${API}/storage/v1/object${path}`, {
    method,
    headers: { apikey: KEY, Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': body instanceof Uint8Array ? 'image/png' : 'application/json' }), ...headers },
    body: body === undefined || body instanceof Uint8Array ? body : JSON.stringify(body),
  })
  const removeImage = (name, token) => storage('DELETE', '/product-images', { token, body: { prefixes: [img(name)] } })
  const imageIntact = async (name) => {
    const res = await storage('GET', `/authenticated/product-images/${img(name)}`, { token: SERVICE_ROLE_JWT, headers: { apikey: SERVICE_ROLE_JWT } })
    return res.ok && Buffer.from(await res.arrayBuffer()).equals(Buffer.from(PNG))
  }
  const recordRejected = async (kase, name, res) => {
    const intact = await imageIntact(name)
    record('Storage policies', kase, 'image intact', `${res.status} intact=${intact}`, intact)
  }
  const uploadImage = async (name, token) => {
    const up = await upload(img(name), 'image/png', token)
    if (!up.ok) throw new Error(`upload failed: ${up.status} ${await up.text()}`)
  }
  const createWithImage = async (title, name) => {
    await uploadImage(name, alice.token)
    return (await call('POST', '/products', { token: alice.token, body: { title, imagePath: img(name) } })).json.data.id
  }
  const OTHER_PNG = new Uint8Array([...PNG, 0])

  for (const name of ['upsert', 'replace', 'move', 'delete', 'bulk-delete']) {
    const id = await createWithImage(`Guard active ${name}`, name)
    await t('POST /products/:id/publish', `publish product for image ${name}`, '200', 'POST', `/products/${id}/publish`, { token: alice.token, body: { updatedAt: await updatedAt(id) } })
  }
  await recordRejected('teammate upserts over active product image', 'upsert', await storage('POST', `/product-images/${img('upsert')}`, { body: OTHER_PNG, headers: { 'x-upsert': 'true' } }))
  await recordRejected('teammate replaces active product image', 'replace', await storage('PUT', `/product-images/${img('replace')}`, { body: OTHER_PNG }))
  await recordRejected('teammate moves active product image', 'move', await storage('POST', '/move', { body: { bucketId: 'product-images', sourceKey: img('move'), destinationKey: img('moved') } }))
  await recordRejected('teammate deletes active product image', 'delete', await storage('DELETE', `/product-images/${img('delete')}`))
  await recordRejected('teammate bulk deletes active product image', 'bulk-delete', await removeImage('bulk-delete'))

  const draft = await createWithImage('Guard draft', 'draft-old')
  await recordRejected('teammate deletes draft image in use', 'draft-old', await removeImage('draft-old'))
  await uploadImage('draft-new', adam.token)
  await r('PostgREST update', 'teammate points draft to new image', '200', 'PATCH', `/products?id=eq.${draft}&select=image_path`, { token: adam.token, body: { image_path: img('draft-new') } }, (res) => res.status === 200 && res.json[0]?.image_path === img('draft-new'))
  await uploadImage('unused', alice.token)
  await recordRejected('other team deletes unused image', 'unused', await removeImage('unused', bella.token))
  await removeImage('draft-old')
  const draftImages = { old: await imageExists(img('draft-old')), new: await imageIntact('draft-new') }
  record('Storage policies', 'teammate deletes replaced draft image', '{"old":false,"new":true}', JSON.stringify(draftImages), !draftImages.old && draftImages.new)

  const deleted = await createWithImage('Guard deleted', 'deleted')
  await call('DELETE', `/products/${deleted}`, { token: alice.token })
  await recordRejected('teammate deletes soft-deleted product image', 'deleted', await removeImage('deleted'))
}

{
  const image = `${ALPHA}/conflict-${stamp}.png`
  const up = await upload(image, 'image/png')
  if (!up.ok) throw new Error(`upload failed: ${up.status} ${await up.text()}`)
  const { id, updatedAt: opened } = (await call('POST', '/products', { token: alice.token, body: { title: 'Conflict draft', description: 'Original', imagePath: image } })).json.data
  const path = `/products/${id}`

  await t('PATCH /products/:id', 'only updatedAt', '400 VALIDATION_ERROR', 'PATCH', path, { token: alice.token, body: { updatedAt: opened } })
  await t('PATCH /products/:id', 'missing updatedAt', '400 VALIDATION_ERROR', 'PATCH', path, { token: alice.token, body: { title: 'x' } }, (res) => res.json.error.details[0].field === 'updatedAt')
  for (const value of ['yesterday', '2026-01-01', '0000-01-01T00:00:00Z', '2026-01-01T00:00:00+23:59', '', null, 1]) {
    await t('PATCH /products/:id', `updatedAt ${JSON.stringify(value)}`, '400 VALIDATION_ERROR', 'PATCH', path, { token: alice.token, body: { title: 'x', updatedAt: value } })
  }

  const first = await t('PATCH /products/:id', 'current updatedAt', '200', 'PATCH', path, { token: alice.token, body: { description: 'Edited by Alice', updatedAt: opened } }, (res) => res.json.data.description === 'Edited by Alice' && res.json.data.updatedAt !== opened)
  await t('PATCH /products/:id', 'teammate sends old updatedAt', '409 PRODUCT_CHANGED', 'PATCH', path, { token: adam.token, body: { title: 'Edited by Adam', description: 'Original', imagePath: null, updatedAt: opened } })
  await t('GET /products/:id', 'first change kept after conflict', '200', 'GET', path, { token: adam.token }, (res) => res.json.data.title === 'Conflict draft' && res.json.data.description === 'Edited by Alice' && res.json.data.imagePath === image)
  const kept = await imageExists(image)
  record('Storage after PATCH', 'conflict keeps file', 'true', `${kept}`, kept)

  const second = await t('PATCH /products/:id', 'updatedAt from previous PATCH response', '200', 'PATCH', path, { token: adam.token, body: { title: 'Edited by Adam', updatedAt: first.json?.data?.updatedAt } }, (res) => res.json.data.title === 'Edited by Adam' && res.json.data.description === 'Edited by Alice')
  const racers = await Promise.all([alice, adam].map(({ token }, i) => call('PATCH', path, { token, body: { title: `Race ${i}`, updatedAt: second.json?.data?.updatedAt } })))
  const statuses = racers.map((res) => res.status).sort().join()
  record('PATCH /products/:id', 'parallel edits with the same updatedAt', '200,409', statuses, statuses === '200,409')

  const beforePublish = await updatedAt(id)
  const publish = `${path}/publish`
  await t('POST /products/:id/publish', 'missing updatedAt', '400 VALIDATION_ERROR', 'POST', publish, { token: alice.token, body: {} }, (res) => res.json.error.details[0].field === 'updatedAt')
  await t('POST /products/:id/publish', 'no body', '400 INVALID_JSON', 'POST', publish, { token: alice.token })
  await t('POST /products/:id/publish', 'invalid updatedAt', '400 VALIDATION_ERROR', 'POST', publish, { token: alice.token, body: { updatedAt: 'yesterday' } })
  await t('POST /products/:id/publish', 'unknown field', '400 VALIDATION_ERROR', 'POST', publish, { token: alice.token, body: { updatedAt: beforePublish, title: 'x' } })
  const edited = await call('PATCH', path, { token: adam.token, body: { title: 'Adam before publish', updatedAt: beforePublish } })
  await t('POST /products/:id/publish', 'old updatedAt after teammate edit', '409 PRODUCT_CHANGED', 'POST', publish, { token: alice.token, body: { updatedAt: beforePublish } })
  await t('GET /products/:id', 'still a draft with teammate changes', '200', 'GET', path, { token: alice.token }, (res) => res.json.data.status === 'draft' && res.json.data.title === 'Adam before publish' && res.json.data.updatedAt === edited.json.data.updatedAt)
  const publishers = await Promise.all([alice, adam].map(({ token }) => call('POST', publish, { token, body: { updatedAt: edited.json.data.updatedAt } })))
  const publishStatuses = publishers.map((res) => res.status).sort().join()
  record('POST /products/:id/publish', 'parallel publishes with the same updatedAt', '200,400 or 200,409', publishStatuses, ['200,400', '200,409'].includes(publishStatuses))
  await t('PATCH /products/:id', 'old updatedAt after publish', '400 PRODUCT_NOT_EDITABLE', 'PATCH', path, { token: adam.token, body: { title: 'x', updatedAt: beforePublish } })
}

await t('PATCH /products/:id', 'active product', '400 PRODUCT_NOT_EDITABLE', 'PATCH', `/products/${P_DESK}`, { token: alice.token, body: { updatedAt: await updatedAt(P_DESK), title: 'x' } })
await t('PATCH /products/:id', 'deleted product', '400 PRODUCT_NOT_EDITABLE', 'PATCH', `/products/${P_LAMP}`, { token: alice.token, body: { updatedAt: await updatedAt(P_LAMP), title: 'x' } })
await t('PATCH /products/:id', 'other team product', '404 NOT_FOUND', 'PATCH', `/products/${P_GRINDER}`, { token: alice.token, body: { updatedAt: new Date().toISOString(), title: 'hacked' } })
await t('PATCH /products/:id', 'non-existent id', '404 NOT_FOUND', 'PATCH', `/products/${MISSING_ID}`, { token: alice.token, body: { updatedAt: new Date().toISOString(), title: 'x' } })

await t('POST /products/:id/publish', 'draft -> active', '200', 'POST', `/products/${newId}/publish`, { token: alice.token, body: { updatedAt: await updatedAt(newId) } }, (res) => res.json.data.status === 'active')
await t('POST /products/:id/publish', 'already active', '400 INVALID_STATUS_TRANSITION', 'POST', `/products/${newId}/publish`, { token: alice.token, body: { updatedAt: await updatedAt(newId) } })
await t('PATCH /products/:id', 'edit after publish', '400 PRODUCT_NOT_EDITABLE', 'PATCH', `/products/${newId}`, { token: alice.token, body: { updatedAt: await updatedAt(newId), title: 'x' } })
await t('POST /products/:id/publish', 'deleted product', '400 INVALID_STATUS_TRANSITION', 'POST', `/products/${P_LAMP}/publish`, { token: alice.token, body: { updatedAt: await updatedAt(P_LAMP) } })
await t('POST /products/:id/publish', 'other team product', '404 NOT_FOUND', 'POST', `/products/${P_GRINDER}/publish`, { token: alice.token, body: { updatedAt: new Date().toISOString() } })
await t('DELETE /products/:id', 'active -> deleted', '200', 'DELETE', `/products/${newId}`, { token: alice.token }, (res) => res.json.data.status === 'deleted' && Boolean(res.json.data.deletedAt))
await t('DELETE /products/:id', 'already deleted', '400 INVALID_STATUS_TRANSITION', 'DELETE', `/products/${newId}`, { token: alice.token })
await t('DELETE /products/:id', 'draft -> deleted', '200', 'DELETE', `/products/${P_KEYBOARD}`, { token: alice.token }, (res) => res.json.data.status === 'deleted')
await t('DELETE /products/:id', 'other team product', '404 NOT_FOUND', 'DELETE', `/products/${P_GRINDER}`, { token: alice.token })
await t('GET /products/:id', 'Beta product untouched (Bella)', '200', 'GET', `/products/${P_GRINDER}`, { token: bella.token }, (res) => res.json.data.status === 'draft' && res.json.data.title === 'Coffee Grinder')
await t('GET /products', 'deleted products hidden by default', '200', 'GET', '/products', { token: alice.token }, (res) => !res.json.data.items.some((p) => p.id === newId || p.id === P_KEYBOARD))

const restProducts = '/products?select=id,title,created_at,updated_at,deleted_at,status'
await r('PostgREST insert', 'allowed columns; created_at is now', '201, created_at ~ now', 'POST', restProducts, { token: alice.token, body: { team_id: ALPHA, created_by: alice.id, title: 'Direct insert' } }, (res) => res.status === 201 && Math.abs(Date.parse(res.json[0].created_at) - Date.now()) < 60_000 && res.json[0].status === 'draft')
for (const [column, value] of [
  ['created_at', daysAgo(30).toISOString()],
  ['updated_at', daysAgo(30).toISOString()],
  ['deleted_at', daysAgo(30).toISOString()],
  ['status', 'active'],
  ['id', crypto.randomUUID()],
]) {
  await r('PostgREST insert', `sets ${column}`, '42501 permission denied', 'POST', restProducts, { token: alice.token, body: { team_id: ALPHA, created_by: alice.id, title: 'Forged', [column]: value } }, isPermissionDenied)
}
await r('PostgREST update', 'allowed column (title on draft)', '200', 'PATCH', `/products?id=eq.${P_CHAIR}&select=id,title`, { token: alice.token, body: { title: 'Ergonomic Chair v2' } }, (res) => res.status === 200 && res.json[0]?.title === 'Ergonomic Chair v2')
for (const [column, value] of [
  ['created_at', daysAgo(30).toISOString()],
  ['updated_at', daysAgo(30).toISOString()],
  ['deleted_at', daysAgo(30).toISOString()],
  ['team_id', BETA],
  ['created_by', adam.id],
  ['id', crypto.randomUUID()],
]) {
  await r('PostgREST update', `sets ${column}`, '42501 permission denied', 'PATCH', `/products?id=eq.${P_CHAIR}`, { token: alice.token, body: { [column]: value } }, isPermissionDenied)
}
const pathOfLength = (length) => `${ALPHA}/`.padEnd(length, 'x')
const isLengthViolation = (res) => res.status === 400 && res.json?.code === '23514' && res.json.message.includes('products_image_path_length_check')
await r('PostgREST insert', 'image_path of 501 chars', '400 23514', 'POST', restProducts, { token: alice.token, body: { team_id: ALPHA, created_by: alice.id, title: 'Long path', image_path: pathOfLength(501) } }, isLengthViolation)
await r('PostgREST update', 'image_path of 501 chars', '400 23514', 'PATCH', `/products?id=eq.${P_CHAIR}`, { token: alice.token, body: { image_path: pathOfLength(501) } }, isLengthViolation)
await r('PostgREST delete', 'hard delete', '42501 permission denied', 'DELETE', `/products?id=eq.${P_CHAIR}`, { token: alice.token }, isPermissionDenied)
await r('PostgREST select', 'other team rows hidden', '200, empty', 'GET', `/products?id=eq.${P_GRINDER}&select=id`, { token: alice.token }, (res) => res.status === 200 && res.json.length === 0)
await t('GET /products/:id', 'chair created_at unchanged', '200', 'GET', `/products/${P_CHAIR}`, { token: alice.token }, (res) => res.json.data.title === 'Ergonomic Chair v2' && Math.abs(Date.parse(res.json.data.createdAt) - daysAgo(10).getTime()) < 120_000)

const PURGE = '/purge-deleted-products'
const withSecret = (secret) => ({ headers: { 'x-cron-secret': secret } })
await t('POST /purge-deleted-products', 'missing secret', '401 UNAUTHORIZED', 'POST', PURGE)
await t('POST /purge-deleted-products', 'wrong secret', '401 UNAUTHORIZED', 'POST', PURGE, withSecret('wrong-secret'))
await t('POST /purge-deleted-products', 'user token, no secret', '401 UNAUTHORIZED', 'POST', PURGE, { token: alice.token })
await t('GET /purge-deleted-products', 'method not allowed', '405 METHOD_NOT_ALLOWED', 'GET', PURGE, withSecret(CRON_SECRET))

const purgeImage = (name) => `${ALPHA}/purge-${stamp}-${name}.png`
for (const name of ['old', 'recent', 'shared', 'twin']) {
  const up = await upload(purgeImage(name), 'image/png')
  if (!up.ok) throw new Error(`upload failed: ${up.status} ${await up.text()}`)
}
const purgeFixture = (title, status, deletedDaysAgo, image) => ({
  team_id: ALPHA,
  created_by: alice.id,
  title,
  status,
  created_at: daysAgo(30).toISOString(),
  deleted_at: deletedDaysAgo === null ? null : daysAgo(deletedDaysAgo).toISOString(),
  image_path: image ? purgeImage(image) : null,
})
const purgeFixtures = await insertFixtures([
  purgeFixture('Purge expired with image', 'deleted', 20, 'old'),
  purgeFixture('Purge recent with image', 'deleted', 3, 'recent'),
  purgeFixture('Purge expired shared image', 'deleted', 20, 'shared'),
  purgeFixture('Purge active shared image', 'active', null, 'shared'),
  purgeFixture('Purge expired no image', 'deleted', 20, null),
  purgeFixture('Purge expired twin A', 'deleted', 15, 'twin'),
  purgeFixture('Purge expired twin B', 'deleted', 16, 'twin'),
])
const purgeIds = Object.values(purgeFixtures)

async function imageExists(path) {
  const res = await fetch(`${API}/storage/v1/object/authenticated/product-images/${path}`, {
    headers: { apikey: SERVICE_ROLE_JWT, Authorization: `Bearer ${SERVICE_ROLE_JWT}` },
  })
  await res.arrayBuffer()
  return res.ok
}

await t('POST /purge-deleted-products', 'purges expired products and images', '200', 'POST', PURGE, withSecret(CRON_SECRET), (res) => res.json.data.removedProducts >= 5 && res.json.data.removedImages >= 2)
await r('PostgREST select', 'after purge: only recent and active rows left', '200, 2 rows', 'GET', `/products?id=in.(${purgeIds.join(',')})&select=title`, { token: SERVICE_ROLE_JWT, headers: { apikey: SERVICE_ROLE_JWT } }, (res) => res.status === 200 && res.json.map((p) => p.title).sort().join('|') === 'Purge active shared image|Purge recent with image')
{
  const expected = { old: false, recent: true, shared: true, twin: false }
  const actual = Object.fromEntries(await Promise.all(Object.keys(expected).map(async (name) => [name, await imageExists(purgeImage(name))])))
  const pass = Object.keys(expected).every((name) => actual[name] === expected[name])
  record('Storage after purge', 'expired removed; recent and shared kept', JSON.stringify(expected), JSON.stringify(actual), pass)
}
await t('POST /purge-deleted-products', 'second run is a no-op', '200', 'POST', PURGE, withSecret(CRON_SECRET), (res) => res.json.data.removedProducts === 0 && res.json.data.removedImages === 0)

{
  const serviceRole = { token: SERVICE_ROLE_JWT, headers: { apikey: SERVICE_ROLE_JWT } }
  const names = Array.from({ length: 150 }, (_, i) => `bulk-${i}`)
  const longNames = Array.from({ length: 25 }, (_, i) => `long-${i}-`.padEnd(500 - purgeImage('').length, 'x'))
  const uploads = await Promise.all(names.map((name) => upload(purgeImage(name), 'image/png')))
  const failedUpload = uploads.find((res) => !res.ok)
  if (failedUpload) throw new Error(`upload failed: ${failedUpload.status} ${await failedUpload.text()}`)
  const bulkFixtures = await insertFixtures([
    ...names.map((name) => purgeFixture(`Purge ${name}`, 'deleted', 20, name)),
    ...longNames.map((name, i) => purgeFixture(`Purge bulk long path ${i}`, 'deleted', 21, name)),
    purgeFixture('Purge bulk active', 'active', null, 'bulk-0'),
    purgeFixture('Purge bulk recent', 'deleted', 3, 'bulk-149'),
  ])

  await t('POST /purge-deleted-products', '150 images and 25 paths of 500 chars', '200', 'POST', PURGE, withSecret(CRON_SECRET), (res) => res.json.data.removedProducts === 175 && res.json.data.removedImages === 148 && res.json.data.skippedProducts === 0)
  await r('PostgREST select', 'after bulk purge: only active and recent rows left', '200, 2 rows', 'GET', `/products?team_id=eq.${ALPHA}&title=like.Purge%20bulk*&select=title`, serviceRole, (res) => res.status === 200 && res.json.map((p) => p.title).sort().join('|') === 'Purge bulk active|Purge bulk recent')

  const listed = await fetch(`${API}/storage/v1/object/list/product-images`, {
    method: 'POST',
    headers: { apikey: SERVICE_ROLE_JWT, Authorization: `Bearer ${SERVICE_ROLE_JWT}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefix: ALPHA, search: `purge-${stamp}-bulk-`, limit: 200 }),
  })
  const files = (await listed.json()).map((file) => `${ALPHA}/${file.name}`).sort().join()
  const kept = [purgeImage('bulk-0'), purgeImage('bulk-149')].sort().join()
  record('Storage after bulk purge', 'only images still in use are kept', '2 files', `${files ? files.split(',').length : 0} files`, files === kept)

  const leftovers = [bulkFixtures['Purge bulk active'], bulkFixtures['Purge bulk recent']]
  const removed = await rest('DELETE', `/products?id=in.(${leftovers.join(',')})`, serviceRole)
  if (removed.status !== 200) console.warn(`Could not remove bulk purge fixtures: ${removed.status}`)
}
await r('PostgREST rpc', 'find_images_in_use as a user', '42501 permission denied', 'POST', '/rpc/find_images_in_use', { token: alice.token, body: { p_paths: [], p_cutoff: new Date().toISOString() } }, isPermissionDenied)

{
  const res = await fetch(`${API}/storage/v1/object/product-images`, {
    method: 'DELETE',
    headers: { apikey: SERVICE_ROLE_JWT, Authorization: `Bearer ${SERVICE_ROLE_JWT}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes: uploadedPaths }),
  })
  if (!res.ok) console.warn(`Could not remove test uploads: ${res.status}`)
}

const esc = (s) => String(s).replaceAll('|', '\\|')
console.log('| # | Endpoint | Case | Expected | Actual | Result |')
console.log('|---|---|---|---|---|---|')
rows.forEach((row, i) => console.log(`| ${i + 1} | ${row.map(esc).join(' | ')} |`))
console.log(`\nTotal: ${rows.length}, failed: ${failures}`)
process.exitCode = failures ? 1 : 0
