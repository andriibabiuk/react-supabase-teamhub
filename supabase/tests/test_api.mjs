const API = 'http://127.0.0.1:54321'
const FN = `${API}/functions/v1`
const KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'
const ANON_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0'

const ALPHA = 'aaaaaaaa-0000-0000-0000-000000000001'
const ALICE = '11111111-1111-1111-1111-111111111111'
const P_ALPHA_DRAFT = 'a0000000-0000-0000-0000-000000000001'
const P_ALPHA_ACTIVE = 'a0000000-0000-0000-0000-000000000003'
const P_ALPHA_DELETED = 'a0000000-0000-0000-0000-000000000004'
const P_BETA_DRAFT = 'b0000000-0000-0000-0000-000000000001'

async function login(email, password = 'password123') {
  const r = await fetch(`${API}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const j = await r.json()
  if (!j.access_token) throw new Error(`login failed for ${email}: ${JSON.stringify(j)}`)
  return j.access_token
}

// Email confirmation is required, so test users are created pre-confirmed via the admin API.
const SERVICE_ROLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU'

async function signup(email) {
  const r = await fetch(`${API}/auth/v1/admin/users`, {
    method: 'POST',
    headers: { apikey: SERVICE_ROLE_JWT, Authorization: `Bearer ${SERVICE_ROLE_JWT}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'password123', email_confirm: true, user_metadata: { full_name: email.split('@')[0] } }),
  })
  const j = await r.json()
  if (!j.id) throw new Error(`admin create user failed for ${email}: ${JSON.stringify(j)}`)
  return login(email)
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
  let json = null
  try { json = JSON.parse(text) } catch { /* non-JSON */ }
  return { status: r.status, json, headers: r.headers }
}

function summarize(res) {
  if (res.json?.error) return `${res.status} ${res.json.error.code}: ${res.json.error.message}`
  const d = res.json?.data
  if (d && Array.isArray(d.items)) return `${res.status} items=${d.items.length} total=${d.total} page=${d.page}/${d.pageSize}`
  if (d?.members) return `${res.status} ${d.name} code=${d.inviteCode} members=${d.members.length}`
  if (d?.inviteCode) return `${res.status} team=${d.name} code=${d.inviteCode}`
  if (d?.status) return `${res.status} "${d.title}" status=${d.status}${d.deletedAt ? ' deletedAt=set' : ''}${d.author ? ` author=${d.author.fullName}` : ''}`
  return `${res.status}`
}

async function t(endpoint, kase, expected, method, path, opts, check) {
  const res = await call(method, path, opts)
  const [expStatus, expCode] = expected.split(' ')
  let pass = String(res.status) === expStatus
  if (pass && expCode) pass = res.json?.error?.code === expCode
  if (pass && check) pass = check(res) === true
  if (!pass) failures++
  rows.push([endpoint, kase, expected, summarize(res), pass ? 'PASS' : 'FAIL'])
  return res
}

const alice = await login('alice@alpha.test')
const adam = await login('adam@alpha.test')
const bella = await login('bella@beta.test')
const stamp = Date.now()
const joiner = await signup(`joiner${stamp}@test.test`)
const creator = await signup(`creator${stamp}@test.test`)
const loner = await signup(`loner${stamp}@test.test`)

// --- auth / routing -----------------------------------------------------------
await t('GET /products', 'missing token', '401 UNAUTHORIZED', 'GET', '/products')
await t('GET /products', 'non-Bearer scheme', '401 UNAUTHORIZED', 'GET', '/products', { token: 'Basic abc' })
await t('GET /products', 'garbage token', '401 UNAUTHORIZED', 'GET', '/products', { token: 'not.a.jwt' })
await t('GET /products', 'anon key as Bearer', '401 UNAUTHORIZED', 'GET', '/products', { token: ANON_JWT })
await t('POST /teams/memberships', 'missing token', '401 UNAUTHORIZED', 'POST', '/teams/memberships', { body: { inviteCode: 'ALPHA234' } })
await t('GET /teams/me', 'missing token', '401 UNAUTHORIZED', 'GET', '/teams/me')
await t('GET /products/unknown/x', 'unknown route', '404 NOT_FOUND', 'GET', '/products/x/y/z', { token: alice })
await t('GET /products', 'CORS header on response', '200', 'GET', '/products', { token: alice }, (r) => r.headers.get('access-control-allow-origin') === '*')

// --- teams --------------------------------------------------------------------
await t('GET /teams/me', 'member (Alice)', '200', 'GET', '/teams/me', { token: alice }, (r) => r.json.data.inviteCode === 'ALPHA234' && r.json.data.members.length === 2)
await t('GET /teams/me', 'user without team', '404 NO_TEAM', 'GET', '/teams/me', { token: loner })
await t('POST /teams', 'empty name', '400 VALIDATION_ERROR', 'POST', '/teams', { token: creator, body: { name: '   ' } })
await t('POST /teams', 'missing name', '400 VALIDATION_ERROR', 'POST', '/teams', { token: creator, body: {} })
await t('POST /teams', 'invalid JSON', '400 INVALID_JSON', 'POST', '/teams', { token: creator, rawBody: '{oops' })
await t('POST /teams', 'unknown field', '400 VALIDATION_ERROR', 'POST', '/teams', { token: creator, body: { name: 'X', inviteCode: 'AAAAAAAA' } })
await t('POST /teams', 'name > 100 chars', '400 VALIDATION_ERROR', 'POST', '/teams', { token: creator, body: { name: 'x'.repeat(101) } })
await t('POST /teams', 'happy path', '201', 'POST', '/teams', { token: creator, body: { name: 'Team Gamma' } }, (r) => /^[A-HJ-NP-Z2-9]{8}$/.test(r.json.data.inviteCode))
await t('POST /teams', 'already in a team', '400 BUSINESS_RULE_VIOLATION', 'POST', '/teams', { token: creator, body: { name: 'Another' } })
await t('GET /teams/me', 'creator sees new team', '200', 'GET', '/teams/me', { token: creator }, (r) => r.json.data.name === 'Team Gamma' && r.json.data.members.length === 1)
await t('POST /teams/memberships', 'unknown code', '400 BUSINESS_RULE_VIOLATION', 'POST', '/teams/memberships', { token: joiner, body: { inviteCode: 'ZZZZZZZZ' } }, (r) => r.json.error.message === 'Invalid invite code')
await t('POST /teams/memberships', 'malformed code', '400 BUSINESS_RULE_VIOLATION', 'POST', '/teams/memberships', { token: joiner, body: { inviteCode: '0O1I' } }, (r) => r.json.error.message === 'Invalid invite code')
await t('POST /teams/memberships', 'missing inviteCode', '400 VALIDATION_ERROR', 'POST', '/teams/memberships', { token: joiner, body: {} })
await t('POST /teams/memberships', 'happy path (lowercase, spaces)', '201', 'POST', '/teams/memberships', { token: joiner, body: { inviteCode: ' beta2345 ' } }, (r) => r.json.data.name === 'Team Beta')
await t('POST /teams/memberships', 'already in a team', '400 BUSINESS_RULE_VIOLATION', 'POST', '/teams/memberships', { token: joiner, body: { inviteCode: 'ALPHA234' } })
await t('POST /teams/memberships', 'name in body (no op switching)', '400 VALIDATION_ERROR', 'POST', '/teams/memberships', { token: loner, body: { name: 'X' } })
await t('POST /teams/create', 'old route removed', '404 NOT_FOUND', 'POST', '/teams/create', { token: loner, body: { name: 'X' } })
await t('POST /teams/join', 'old route removed', '404 NOT_FOUND', 'POST', '/teams/join', { token: loner, body: { inviteCode: 'ALPHA234' } })
await t('GET /products', 'joiner now sees Beta products', '200', 'GET', '/products', { token: joiner }, (r) => r.json.data.total === 3 && r.json.data.items.every((p) => p.teamId !== ALPHA))

// --- products: list -------------------------------------------------------------
const day = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)
await t('GET /products', 'default (excludes deleted)', '200', 'GET', '/products', { token: alice }, (r) => r.json.data.total === 3 && r.json.data.items.every((p) => p.status !== 'deleted') && r.json.data.pageSize === 10)
await t('GET /products', 'author embedded', '200', 'GET', '/products', { token: alice }, (r) => r.json.data.items.every((p) => p.author && p.author.fullName))
await t('GET /products', 'ordered by createdAt desc', '200', 'GET', '/products', { token: alice }, (r) => r.json.data.items.every((p, i, a) => i === 0 || a[i - 1].createdAt >= p.createdAt))
await t('GET /products', 'status=deleted', '200', 'GET', '/products?status=deleted', { token: alice }, (r) => r.json.data.total === 2 && r.json.data.items.every((p) => p.status === 'deleted'))
await t('GET /products', 'status=draft', '200', 'GET', '/products?status=draft', { token: alice }, (r) => r.json.data.total === 2)
await t('GET /products', 'page=2&pageSize=1', '200', 'GET', '/products?page=2&pageSize=1', { token: alice }, (r) => r.json.data.items.length === 1 && r.json.data.total === 3)
await t('GET /products', 'page past the end', '200', 'GET', '/products?page=99', { token: alice }, (r) => r.json.data.items.length === 0 && r.json.data.total === 3)
await t('GET /products', 'search=chair', '200', 'GET', '/products?search=chair', { token: alice }, (r) => r.json.data.total === 1 && r.json.data.items[0].title === 'Ergonomic Chair')
await t('GET /products', 'search websearch "keyboard or lamp"', '200', 'GET', `/products?search=${encodeURIComponent('keyboard or lamp')}`, { token: alice }, (r) => r.json.data.total === 1)
await t('GET /products', 'search -chair (negation)', '200', 'GET', `/products?search=${encodeURIComponent('desk -standing')}`, { token: alice }, (r) => r.json.data.total === 0)
await t('GET /products', 'search Beta title as Alice', '200', 'GET', '/products?search=espresso', { token: alice }, (r) => r.json.data.total === 0)
await t('GET /products', 'createdBy=Alice', '200', 'GET', `/products?createdBy=${ALICE}`, { token: alice }, (r) => r.json.data.total === 2 && r.json.data.items.every((p) => p.createdBy === ALICE))
await t('GET /products', 'createdFrom (last 4 days)', '200', 'GET', `/products?createdFrom=${day(4)}`, { token: alice }, (r) => r.json.data.total === 2)
await t('GET /products', 'createdTo (date, inclusive)', '200', 'GET', `/products?createdTo=${day(5)}`, { token: alice }, (r) => r.json.data.total === 1)
await t('GET /products', 'createdFrom+createdTo datetime', '200', 'GET', `/products?createdFrom=${encodeURIComponent(new Date(Date.now() - 11 * 864e5).toISOString())}&createdTo=${encodeURIComponent(new Date(Date.now() - 9 * 864e5).toISOString())}`, { token: alice }, (r) => r.json.data.total === 1)
await t('GET /products', 'createdFrom > createdTo', '400 VALIDATION_ERROR', 'GET', `/products?createdFrom=${day(1)}&createdTo=${day(5)}`, { token: alice })
await t('GET /products', 'pageSize=51', '400 VALIDATION_ERROR', 'GET', '/products?pageSize=51', { token: alice })
await t('GET /products', 'page=0', '400 VALIDATION_ERROR', 'GET', '/products?page=0', { token: alice })
await t('GET /products', 'status=bogus', '400 VALIDATION_ERROR', 'GET', '/products?status=bogus', { token: alice })
await t('GET /products', 'createdBy not a uuid', '400 VALIDATION_ERROR', 'GET', '/products?createdBy=abc', { token: alice })
await t('GET /products', 'createdFrom not a date', '400 VALIDATION_ERROR', 'GET', '/products?createdFrom=yesterday', { token: alice })
await t('GET /products', 'Bella sees only Beta', '200', 'GET', '/products', { token: bella }, (r) => r.json.data.items.every((p) => p.teamId !== ALPHA))
await t('GET /products', 'user without team', '200', 'GET', '/products', { token: loner }, (r) => r.json.data.total === 0)

// --- products: read -------------------------------------------------------------
await t('GET /products/:id', 'own product', '200', 'GET', `/products/${P_ALPHA_DRAFT}`, { token: alice }, (r) => r.json.data.author.id === ALICE)
await t('GET /products/:id', 'own soft-deleted product', '200', 'GET', `/products/${P_ALPHA_DELETED}`, { token: alice }, (r) => r.json.data.status === 'deleted')
await t('GET /products/:id', 'other team product', '404 NOT_FOUND', 'GET', `/products/${P_BETA_DRAFT}`, { token: alice })
await t('GET /products/:id', 'non-existent id', '404 NOT_FOUND', 'GET', '/products/00000000-0000-0000-0000-000000000000', { token: alice })
await t('GET /products/:id', 'invalid id', '400 VALIDATION_ERROR', 'GET', '/products/not-a-uuid', { token: alice })

// --- products: create -----------------------------------------------------------
const created = await t('POST /products', 'happy path (no image -> imageUrl null)', '201', 'POST', '/products', { token: alice, body: { title: 'Desk Organizer', description: 'Bamboo tray' } }, (r) => r.json.data.status === 'draft' && r.json.data.createdBy === ALICE && r.json.data.teamId === ALPHA && r.json.data.imageUrl === null && 'imagePath' in r.json.data)
const newId = created.json?.data?.id

// upload two real images as Alice through the Storage API
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new TextEncoder().encode(String(stamp))])
for (const name of ['organizer.png', 'lamp.png']) {
  const up = await fetch(`${API}/storage/v1/object/product-images/${ALPHA}/${name}`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${alice}`, 'Content-Type': 'image/png', 'x-upsert': 'true' },
    body: PNG,
  })
  if (!up.ok) throw new Error(`upload failed: ${up.status} ${await up.text()}`)
}
const SIGNED_PREFIX = `${API}/storage/v1/object/sign/product-images/${ALPHA}/`
const withImage = await t('POST /products', 'with own imagePath -> imageUrl', '201', 'POST', '/products', { token: alice, body: { title: 'Image product one', imagePath: `${ALPHA}/organizer.png` } }, (r) => r.json.data.imagePath === `${ALPHA}/organizer.png` && r.json.data.imageUrl?.startsWith(SIGNED_PREFIX))
const imageId = withImage.json?.data?.id
await t('POST /products', 'second image product', '201', 'POST', '/products', { token: alice, body: { title: 'Image product two', imagePath: `${ALPHA}/lamp.png` } }, (r) => r.json.data.imageUrl?.startsWith(SIGNED_PREFIX))
await t('POST /products', 'imagePath to missing file -> imageUrl null', '201', 'POST', '/products', { token: alice, body: { title: 'Image product missing', imagePath: `${ALPHA}/missing.png` } }, (r) => r.json.data.imagePath === `${ALPHA}/missing.png` && r.json.data.imageUrl === null)
{
  const url = withImage.json?.data?.imageUrl
  const res = url ? await fetch(url) : null
  const bytes = res ? new Uint8Array(await res.arrayBuffer()) : new Uint8Array()
  const same = bytes.length === PNG.length && bytes.every((b, i) => b === PNG[i])
  const token = url ? new URL(url).searchParams.get('token') : null
  const payload = token ? JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()) : {}
  const ttl = payload.exp - payload.iat
  const pass = res?.status === 200 && same && ttl === 3600
  if (!pass) failures++
  rows.push(['GET imageUrl (signed)', 'open URL without auth; bytes match; TTL', '200, same bytes, 3600s', `${res?.status} sameBytes=${same} ttl=${ttl}s`, pass ? 'PASS' : 'FAIL'])
}
await t('GET /products/:id', 'imageUrl on single product', '200', 'GET', `/products/${imageId}`, { token: alice }, (r) => r.json.data.imageUrl?.startsWith(SIGNED_PREFIX))
await t('GET /products', 'list: imageUrl per item (batch)', '200', 'GET', `/products?search=${encodeURIComponent('image product')}&status=draft`, { token: alice }, (r) => {
  const byTitle = Object.fromEntries(r.json.data.items.map((p) => [p.title, p]))
  return r.json.data.total === 3
    && byTitle['Image product one'].imageUrl?.includes('organizer.png')
    && byTitle['Image product two'].imageUrl?.includes('lamp.png')
    && byTitle['Image product missing'].imageUrl === null
})
await t('GET /products', 'list: items without image have imageUrl null', '200', 'GET', '/products?status=active', { token: alice }, (r) => r.json.data.items.every((p) => p.imagePath === null && p.imageUrl === null))
await t('POST /products', 'imagePath in other team folder', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice, body: { title: 'x', imagePath: 'bbbbbbbb-0000-0000-0000-000000000002/x.png' } })
await t('POST /products', 'status=active in body', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice, body: { title: 'x', status: 'active' } })
await t('POST /products', 'teamId in body', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice, body: { title: 'x', teamId: 'bbbbbbbb-0000-0000-0000-000000000002' } })
await t('POST /products', 'empty title', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice, body: { title: '  ' } })
await t('POST /products', 'title wrong type', '400 VALIDATION_ERROR', 'POST', '/products', { token: alice, body: { title: 42 } })
await t('POST /products', 'invalid JSON', '400 INVALID_JSON', 'POST', '/products', { token: alice, rawBody: 'nope' })
await t('POST /products', 'user without team', '403 NO_TEAM', 'POST', '/products', { token: loner, body: { title: 'x' } })

// --- products: update -----------------------------------------------------------
await t('PATCH /products/:id', 'edit own draft', '200', 'PATCH', `/products/${newId}`, { token: alice, body: { title: 'Desk Organizer v2', description: null } }, (r) => r.json.data.title === 'Desk Organizer v2' && r.json.data.description === null)
await t('PATCH /products/:id', 'set imagePath -> imageUrl', '200', 'PATCH', `/products/${newId}`, { token: alice, body: { imagePath: `${ALPHA}/lamp.png` } }, (r) => r.json.data.imageUrl?.includes('lamp.png'))
await t('PATCH /products/:id', 'clear imagePath -> imageUrl null', '200', 'PATCH', `/products/${newId}`, { token: alice, body: { imagePath: null } }, (r) => r.json.data.imagePath === null && r.json.data.imageUrl === null)
await t('PATCH /products/:id', 'teammate edits draft', '200', 'PATCH', `/products/${newId}`, { token: adam, body: { description: 'Edited by Adam' } }, (r) => r.json.data.createdBy === ALICE)
await t('PATCH /products/:id', 'empty body', '400 VALIDATION_ERROR', 'PATCH', `/products/${newId}`, { token: alice, body: {} })
await t('PATCH /products/:id', 'status in body', '400 VALIDATION_ERROR', 'PATCH', `/products/${newId}`, { token: alice, body: { status: 'active' } })
await t('PATCH /products/:id', 'imagePath other team', '400 VALIDATION_ERROR', 'PATCH', `/products/${newId}`, { token: alice, body: { imagePath: 'bbbbbbbb-0000-0000-0000-000000000002/x.png' } })
await t('PATCH /products/:id', 'active product', '400 PRODUCT_NOT_EDITABLE', 'PATCH', `/products/${P_ALPHA_ACTIVE}`, { token: alice, body: { title: 'x' } })
await t('PATCH /products/:id', 'deleted product', '400 PRODUCT_NOT_EDITABLE', 'PATCH', `/products/${P_ALPHA_DELETED}`, { token: alice, body: { title: 'x' } })
await t('PATCH /products/:id', 'other team product', '404 NOT_FOUND', 'PATCH', `/products/${P_BETA_DRAFT}`, { token: alice, body: { title: 'hacked' } })

// --- products: publish / delete -------------------------------------------------
await t('POST /products/:id/publish', 'draft -> active', '200', 'POST', `/products/${newId}/publish`, { token: alice }, (r) => r.json.data.status === 'active')
await t('POST /products/:id/publish', 'already active', '400 INVALID_STATUS_TRANSITION', 'POST', `/products/${newId}/publish`, { token: alice })
await t('PATCH /products/:id', 'edit after publish', '400 PRODUCT_NOT_EDITABLE', 'PATCH', `/products/${newId}`, { token: alice, body: { title: 'x' } })
await t('POST /products/:id/publish', 'deleted product', '400 INVALID_STATUS_TRANSITION', 'POST', `/products/${P_ALPHA_DELETED}/publish`, { token: alice })
await t('POST /products/:id/publish', 'other team product', '404 NOT_FOUND', 'POST', `/products/${P_BETA_DRAFT}/publish`, { token: alice })
await t('DELETE /products/:id', 'active -> deleted', '200', 'DELETE', `/products/${newId}`, { token: alice }, (r) => r.json.data.status === 'deleted' && Boolean(r.json.data.deletedAt))
await t('DELETE /products/:id', 'already deleted', '400 INVALID_STATUS_TRANSITION', 'DELETE', `/products/${newId}`, { token: alice })
await t('DELETE /products/:id', 'draft -> deleted', '200', 'DELETE', `/products/${P_ALPHA_DRAFT}`, { token: alice }, (r) => r.json.data.status === 'deleted')
await t('DELETE /products/:id', 'other team product', '404 NOT_FOUND', 'DELETE', `/products/${P_BETA_DRAFT}`, { token: alice })
await t('GET /products/:id', 'Beta product untouched (Bella)', '200', 'GET', `/products/${P_BETA_DRAFT}`, { token: bella }, (r) => r.json.data.status === 'draft' && r.json.data.title === 'Coffee Grinder')
await t('GET /products', 'deleted product hidden by default', '200', 'GET', '/products', { token: alice }, (r) => !r.json.data.items.some((p) => p.id === newId))

// --- output -----------------------------------------------------------------------
const esc = (s) => String(s).replaceAll('|', '\\|')
console.log('| # | Endpoint | Case | Expected | Actual | Result |')
console.log('|---|---|---|---|---|---|')
rows.forEach((r, i) => console.log(`| ${i + 1} | ${r.map(esc).join(' | ')} |`))
console.log(`\nTotal: ${rows.length}, failed: ${failures}`)
process.exitCode = failures ? 1 : 0
