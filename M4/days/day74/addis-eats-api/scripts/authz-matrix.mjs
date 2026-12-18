// Day 62: the authorisation matrix, run against a RUNNING server that has JUST started
// (the calls mutate data: restart the server before running it again).
//   node scripts/authz-matrix.mjs                 run everything, compare with the expected table
//   node scripts/authz-matrix.mjs --markdown      print the table (this is how docs/authz-matrix.md is made)
const HOST = process.env.HOST ?? 'http://localhost:3000/api/v1';

const USERS = {
  staff:   { email: 'staff@addis-eats.et', password: 'Staff-Passw0rd!',   what: 'staff' },
  almaz:   { email: 'almaz@example.et',    password: 'Almaz-Passw0rd!',   what: 'customer, owns the ODD order ids' },
  dawit:   { email: 'dawit@example.et',    password: 'Dawit-Passw0rd!',   what: 'customer, owns the EVEN order ids' },
  abebe:   { email: 'abebe@addis-eats.et', password: 'Abebe-Passw0rd!',   what: 'courier, assigned to orders 2, 3, 9, 10, 12' },
  meseret: { email: 'meseret@yod.et',      password: 'Meseret-Passw0rd!', what: 'restaurant, manages restaurant 1' },
};

// ---- the collections: run FIRST, before any call changes the data.  [who, path, expected total, who must own every item]
const COLLECTIONS = [
  ['staff',   '/orders', 14, null],
  ['almaz',   '/orders', 7, { customerId: 2 }],
  ['dawit',   '/orders', 7, { customerId: 3 }],
  ['abebe',   '/orders', 5, { courierId: 4 }],
  ['meseret', '/orders', 0, null],
  ['almaz',   '/restaurants/1/orders', 3, { customerId: 2 }],
  ['dawit',   '/restaurants/1/orders', 1, { customerId: 3 }],
  ['staff',   '/restaurants/1/orders', 4, null],
  ['almaz',   '/orders?status=PENDING', 4, { customerId: 2 }],
];

// ---- the matrix: [rule, who, method, path, body, expected status, why]. Order matters (see the comments).
const R1 = 'Staff may read any order';
const R2 = 'A customer reads their own order';
const R3 = 'A customer cancels their own order, only while PENDING';
const R4 = 'A courier updates status, only on orders assigned to them';
const R5 = 'A courier moves an order only forward (PREPARING or ON_THE_WAY)';
const R6 = 'A restaurant edits dishes, only on its own menu';
const move = (status) => ({ status });
export const ROWS = [
  [R1, 'staff',   'GET', '/orders/2', null, 200, 'staff bypass'],
  [R1, 'almaz',   'GET', '/orders/2', null, 404, "Dawit's order: hidden (a stranger)"],
  [R1, 'dawit',   'GET', '/orders/2', null, 200, 'the owner'],
  [R1, 'abebe',   'GET', '/orders/2', null, 200, 'assigned courier'],
  [R1, 'meseret', 'GET', '/orders/2', null, 404, 'no rule lets a restaurant read orders'],

  [R2, 'staff',   'GET', '/orders/1', null, 200, 'staff bypass'],
  [R2, 'almaz',   'GET', '/orders/1', null, 200, 'her own'],
  [R2, 'dawit',   'GET', '/orders/1', null, 404, "Almaz's order: hidden"],
  [R2, 'abebe',   'GET', '/orders/1', null, 404, 'not assigned to him'],
  [R2, 'meseret', 'GET', '/orders/1', null, 404, 'no rule lets a restaurant read orders'],

  [R3, 'almaz',   'DELETE', '/orders/3', null, 403, 'own order, but ON_THE_WAY: visible, not cancellable'],
  [R3, 'dawit',   'DELETE', '/orders/3', null, 404, "Almaz's order: hidden"],
  [R3, 'abebe',   'DELETE', '/orders/3', null, 403, 'the courier role may not cancel (RolesGuard)'],
  [R3, 'meseret', 'DELETE', '/orders/3', null, 403, 'the restaurant role may not cancel (RolesGuard)'],
  [R3, 'almaz',   'DELETE', '/orders/5', null, 204, 'own order, PENDING'],
  [R3, 'staff',   'DELETE', '/orders/8', null, 204, 'staff may cancel any'],

  [R4, 'almaz',   'PATCH', '/orders/10/status', move('DELIVERED'), 403, 'customers never change status (RolesGuard)'],
  [R4, 'dawit',   'PATCH', '/orders/10/status', move('DELIVERED'), 403, 'even the OWNER: not a courier (RolesGuard)'],
  [R4, 'meseret', 'PATCH', '/orders/10/status', move('DELIVERED'), 403, 'the restaurant role may not (RolesGuard)'],
  [R4, 'abebe',   'PATCH', '/orders/11/status', move('ON_THE_WAY'), 404, 'a courier role, but order 11 is not assigned to him: hidden'],
  [R4, 'abebe',   'PATCH', '/orders/10/status', move('DELIVERED'), 200, 'assigned, ON_THE_WAY to DELIVERED'],
  [R4, 'staff',   'PATCH', '/orders/13/status', move('PREPARING'), 200, 'staff, a legal move'],

  [R5, 'abebe',   'PATCH', '/orders/9/status',  move('ON_THE_WAY'), 200, 'picks up: PREPARING to ON_THE_WAY'],
  [R5, 'abebe',   'PATCH', '/orders/2/status',  move('CANCELLED'), 403, 'a legal transition, but a courier may not cancel by status'],
  [R5, 'abebe',   'PATCH', '/orders/12/status', move('PENDING'), 403, 'DELIVERED: no longer in his hands'],
  [R5, 'staff',   'PATCH', '/orders/12/status', move('PENDING'), 409, 'allowed to try, but DELIVERED can never go back: the state machine'],

  [R6, 'meseret', 'PATCH', '/dishes/1', { priceSantim: 33000 }, 200, "dish 1 is on restaurant 1's menu"],
  [R6, 'meseret', 'PATCH', '/dishes/4', { priceSantim: 36000 }, 404, "dish 4 is on another restaurant's menu: concealed as not found"],
  [R6, 'almaz',   'PATCH', '/dishes/1', { priceSantim: 1 }, 403, 'customers never edit dishes'],
  [R6, 'dawit',   'PATCH', '/dishes/1', { priceSantim: 1 }, 403, 'customers never edit dishes'],
  [R6, 'abebe',   'PATCH', '/dishes/1', { priceSantim: 1 }, 403, 'couriers never edit dishes'],
  [R6, 'staff',   'PATCH', '/dishes/4', { priceSantim: 35000 }, 200, 'staff may edit any'],
];

if (process.argv.includes('--markdown')) {
  const out = ['# Authorisation matrix', '',
    'Generated by `node scripts/authz-matrix.mjs --markdown`: the SAME table the script checks, so this document cannot drift from it.', '',
    '| Actor | Who they are |', '|---|---|', ...Object.entries(USERS).map(([k, u]) => `| ${k} | ${u.what} |`), '',
    '| Rule | Actor | Request | Expected | Why |', '|---|---|---|---|---|',
    ...ROWS.map(([rule, who, m, path, body, status, why]) => `| ${rule} | ${who} | \`${m} ${path}${body ? ' ' + JSON.stringify(body) : ''}\` | **${status}** | ${why} |`)];
  console.log(out.join('\n')); process.exit(0);
}

let failed = 0, total = 0;
const check = (ok, line, detail = '') => { total += 1; if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${line}${!ok && detail ? '\n        ' + detail : ''}`); };

async function call(method, path, token, body) {
  const res = await fetch(HOST + path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text(); let json; try { json = text ? JSON.parse(text) : undefined; } catch { json = undefined; }
  return { status: res.status, json, text };
}

const tokens = {};
for (const [name, u] of Object.entries(USERS)) {
  const r = await call('POST', '/auth/login', undefined, { email: u.email, password: u.password });
  tokens[name] = r.json?.accessToken;
  if (!tokens[name]) { console.error(`cannot log in as ${name} (${r.status}): is the server freshly started in development, so the seed users exist?`); process.exit(2); }
}

console.log('== collections: a list shows only what the caller may read ==');
for (const [who, path, total, owner] of COLLECTIONS) {
  const r = await call('GET', path, tokens[who]);
  const items = r.json?.items ?? [];
  const mine = !owner || items.every((o) => Object.entries(owner).every(([k, v]) => o[k] === v));
  check(r.status === 200 && r.json?.total === total && items.length === total && mine,
    `${who.padEnd(8)} GET ${path.padEnd(28)} -> total ${total}${owner ? ' and every item is theirs' : ''}`,
    `got ${r.status}, total ${r.json?.total}, items ${items.length}, all theirs: ${mine}`);
}

console.log('\n== 404 must hide the difference: "not yours" and "does not exist" look the same ==');
const stranger = await call('GET', '/orders/1', tokens.dawit);
const missing = await call('GET', '/orders/9999', tokens.dawit);
check(stranger.status === 404 && missing.status === 404, "a stranger's order and a missing order both answer 404", `${stranger.status} / ${missing.status}`);
const strip = (m) => String(m).replace(/\d+/, 'N');
check(strip(stranger.json?.message) === strip(missing.json?.message) && /^Order \d+ not found$/.test(stranger.json?.message ?? ''),
  'the status AND the message have the same shape ("Order N not found")', `${stranger.json?.message} / ${missing.json?.message}`);
check(JSON.stringify(Object.keys(stranger.json ?? {})) === JSON.stringify(Object.keys(missing.json ?? {})), 'the response has the same fields', '');

console.log('\n== the matrix ==');
let rule = '';
for (const [r, who, method, path, body, expected, why] of ROWS) {
  if (r !== rule) { rule = r; console.log(`\n-- ${rule}`); }
  const res = await call(method, path, tokens[who], body);
  check(res.status === expected, `${who.padEnd(8)} ${(method + ' ' + path).padEnd(28)} -> ${expected}  (${why})`, `got ${res.status}: ${res.text.slice(0, 120)}`);
}

console.log('\n== side effects that must NOT have happened ==');
const after = await call('GET', '/orders/3', tokens.staff);
check(after.json?.status === 'ON_THE_WAY', 'the refused cancel left order 3 untouched (still ON_THE_WAY)', JSON.stringify(after.json));
const o2 = await call('GET', '/orders/2', tokens.staff);
check(o2.json?.status === 'PREPARING', 'the courier\'s refused "cancel by status" left order 2 PREPARING', JSON.stringify(o2.json));
const d4 = await call('GET', '/dishes/4', undefined);
check(d4.json?.priceSantim === 35000, "restaurant 1's refused edit left dish 4's price alone", JSON.stringify(d4.json));

console.log(failed === 0 ? `\nall ${total} checks passed` : `\n${failed} of ${total} check(s) failed`);
process.exit(failed === 0 ? 0 : 1);
