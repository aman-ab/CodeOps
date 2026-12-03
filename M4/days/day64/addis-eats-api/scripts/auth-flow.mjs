// Day 61 acceptance criteria 1, 3, 4: the whole flow, end to end, against a RUNNING server.
//   node scripts/auth-flow.mjs                       (HOST defaults to http://localhost:3000/api/v1)
//   WAIT_FOR_EXPIRY=6 node scripts/auth-flow.mjs     (server started with JWT_ACCESS_TTL_SECONDS=5: proves expiry)
const HOST = process.env.HOST ?? 'http://localhost:3000/api/v1';
const STAFF = { email: 'staff@addis-eats.et', password: 'Staff-Passw0rd!' };      // dev seed (users.seed.ts)
const CUSTOMER = { email: 'almaz@example.et', password: 'Almaz-Passw0rd!' };    // dev seed

let failed = 0;
const check = (ok, title, detail = '') => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${title}${!ok && detail ? '\n        ' + detail : ''}`);
};

async function call(method, path, { token, body } = {}) {
  const res = await fetch(HOST + path, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json; try { json = text ? JSON.parse(text) : undefined; } catch { json = undefined; }
  return { status: res.status, text, json };
}

const b64u = (s) => Buffer.from(s, 'base64url').toString('utf8');
const decodePayload = (jwt) => JSON.parse(b64u(jwt.split('.')[1]));

// Same signature, different payload: the attack the signature exists to stop.
function tamper(jwt, changes) {
  const [h, p, s] = jwt.split('.');
  const payload = { ...JSON.parse(b64u(p)), ...changes };
  return [h, Buffer.from(JSON.stringify(payload)).toString('base64url'), s].join('.');
}

const email = `flow-${Date.now()}@example.et`;
const password = 'Flow-Passw0rd-123';

// ---- register
let r = await call('POST', '/auth/register', { body: { email, password } });
check(r.status === 201 && r.json?.email === email, '1  register answers 201 with the new user', `got ${r.status} ${r.text.slice(0, 120)}`);
check(!/hash|argon2|passw/i.test(r.text) && !r.text.includes(password), '2  the register response contains no hash and no password', r.text.slice(0, 200));
check(JSON.stringify(r.json?.roles) === '["customer"]', '   the new account is a customer', JSON.stringify(r.json));

r = await call('POST', '/auth/register', { body: { email, password } });
check(r.status === 409, '3  registering the same email again answers 409', `got ${r.status}`);

r = await call('POST', '/auth/register', { body: { email: `x-${Date.now()}@example.et`, password, roles: ['staff'] } });
check(r.status === 400, '   a client cannot choose its own role (roles in the body: 400)', `got ${r.status}`);

// ---- login: one message for both failures
const wrong = await call('POST', '/auth/login', { body: { email, password: 'not-the-password' } });
const unknown = await call('POST', '/auth/login', { body: { email: `nobody-${Date.now()}@example.et`, password } });
check(wrong.status === 401 && unknown.status === 401, '4  wrong password and unknown email both answer 401', `${wrong.status} / ${unknown.status}`);
check(wrong.json?.message === unknown.json?.message && wrong.json?.message === 'Invalid credentials',
  '   ...with the IDENTICAL message "Invalid credentials"', `${wrong.json?.message} / ${unknown.json?.message}`);

r = await call('POST', '/auth/login', { body: { email, password } });
const tokens = r.json;
check(r.status === 200 && !!tokens?.accessToken && !!tokens?.refreshToken, '5  login answers 200 with an access and a refresh token', `got ${r.status}`);
if (!tokens?.accessToken) { console.log('\ncannot continue without tokens'); process.exit(1); }
check(!/hash|argon2/i.test(r.text), '   the login response contains no hash');

// ---- what is inside a token (it is a postcard)
const payload = decodePayload(tokens.accessToken);
const refreshPayload = decodePayload(tokens.refreshToken);
check(payload.email === email && Array.isArray(payload.roles) && payload.exp > payload.iat && payload.type === 'access',
  '6  the access payload is readable by anyone: sub, email, roles, iat, exp', JSON.stringify(payload));
check(!/hash|passw|phone/i.test(JSON.stringify(payload)), '   ...and holds nothing that should be private');
check(refreshPayload.roles === undefined && refreshPayload.email === undefined && refreshPayload.type === 'refresh',
  '7  the refresh payload carries an id only (no roles, no email)', JSON.stringify(refreshPayload));
console.log(`        access lifetime: ${payload.exp - payload.iat}s, refresh lifetime: ${refreshPayload.exp - refreshPayload.iat}s`);

// ---- who may call what
r = await call('GET', '/restaurants');
check(r.status === 200, '8  GET /restaurants works with NO token', `got ${r.status}`);
r = await call('GET', '/orders');
check(r.status === 401, '9  GET /orders with no token is 401', `got ${r.status}`);
r = await call('GET', '/orders', { token: tokens.accessToken });
check(r.status === 200, '   GET /orders with the token is 200', `got ${r.status}`);
check(r.json?.total === 0 && r.json?.items?.length === 0, '   ...and a brand-new customer sees NO orders (a list shows only your own)', `total ${r.json?.total}`);
r = await call('GET', '/auth/me', { token: tokens.accessToken });
check(r.status === 200 && r.json?.email === email && typeof r.json?.id === 'number', '10 GET /auth/me returns the real req.user', r.text.slice(0, 120));

// ---- tampering
r = await call('GET', '/auth/me', { token: tamper(tokens.accessToken, { roles: ['staff'] }) });
check(r.status === 401, '11 a TAMPERED payload (roles changed to staff) is 401', `got ${r.status}`);
const [h, p, s] = tokens.accessToken.split('.');
r = await call('GET', '/auth/me', { token: `${h}.${p}.${s.slice(0, -2)}xx` });
check(r.status === 401, '    a damaged signature is 401', `got ${r.status}`);
const none = [Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url'), p, ''].join('.');
r = await call('GET', '/auth/me', { token: none });
check(r.status === 401, '12 an "alg: none" token with no signature is 401', `got ${r.status}`);
r = await call('GET', '/auth/me', { token: tokens.refreshToken });
check(r.status === 401, '13 a REFRESH token cannot be used as an access token', `got ${r.status}`);
r = await call('POST', '/auth/refresh', { body: { refreshToken: tokens.accessToken } });
check(r.status === 401, '    an ACCESS token cannot be used as a refresh token', `got ${r.status}`);

// ---- authentication is not authorisation (Day 62: and a stranger's order does not exist, as far as you can tell)
r = await call('DELETE', '/orders/13', { token: tokens.accessToken });
check(r.status === 404, "14 a valid customer token on SOMEONE ELSE'S order is 404 (hidden, not 403)", `got ${r.status}`);
r = await call('PATCH', '/orders/13/status', { token: tokens.accessToken, body: { status: 'PREPARING' } });
check(r.status === 403, '    a customer changing a status is 403 (the role may not)', `got ${r.status}`);
r = await call('POST', '/auth/login', { body: STAFF });
const staff = r.json;
r = await call('DELETE', '/orders/13', { token: staff?.accessToken });
check(r.status === 204, '    the staff token on the same route is 204 (staff may cancel any order)', `got ${r.status}`);

// ---- refresh and rotation
r = await call('POST', '/auth/refresh', { body: { refreshToken: tokens.refreshToken } });
const rotated = r.json;
check(r.status === 200 && rotated?.accessToken && rotated?.refreshToken && rotated.refreshToken !== tokens.refreshToken,
  '15 refresh answers 200 with a NEW pair (no password sent)', `got ${r.status}`);
r = await call('POST', '/auth/refresh', { body: { refreshToken: tokens.refreshToken } });
check(r.status === 401, '16 the OLD refresh token no longer works (rotation)', `got ${r.status}`);
r = await call('GET', '/auth/me', { token: rotated?.accessToken });
check(r.status === 200, '    the new access token works', `got ${r.status}`);

// ---- logout: the honest window
r = await call('POST', '/auth/logout', { token: rotated?.accessToken });
check(r.status === 204, '17 logout answers 204', `got ${r.status}`);
r = await call('POST', '/auth/refresh', { body: { refreshToken: rotated?.refreshToken } });
check(r.status === 401, '    the refresh token is dead after logout', `got ${r.status}`);
r = await call('GET', '/auth/me', { token: rotated?.accessToken });
console.log(`INFO  after logout the ACCESS token answers ${r.status}: it keeps working until it expires. That window is the price of stateless tokens.`);

// ---- expiry (optional)
const wait = Number(process.env.WAIT_FOR_EXPIRY ?? 0);
if (wait > 0) {
  console.log(`      waiting ${wait}s for the access token to expire...`);
  const fresh = (await call('POST', '/auth/login', { body: { email, password } })).json;
  await new Promise((ok) => setTimeout(ok, wait * 1000));
  r = await call('GET', '/auth/me', { token: fresh.accessToken });
  check(r.status === 401, `18 after ${wait}s the original token is 401 (expiry is enforced)`, `got ${r.status}`);
  r = await call('POST', '/auth/refresh', { body: { refreshToken: fresh.refreshToken } });
  check(r.status === 200, '    ...and a refresh still gets a fresh pair', `got ${r.status}`);
}

console.log(failed === 0 ? '\nall checks passed' : `\n${failed} check(s) failed`);
process.exit(failed === 0 ? 0 : 1);
