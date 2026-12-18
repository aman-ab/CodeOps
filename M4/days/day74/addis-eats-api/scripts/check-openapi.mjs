// Usage: node scripts/check-openapi.mjs [openapi.json]
// Day 60, criteria 4 and 6: does the exported document describe the API well enough to order from it?
import { readFileSync } from 'node:fs';

const file = process.argv[2] ?? 'openapi.json';
const doc = JSON.parse(readFileSync(file, 'utf8'));
let failed = 0;
const fail = (m) => { failed += 1; console.log('FAIL  ' + m); };

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];
const ops = [];
for (const [path, item] of Object.entries(doc.paths ?? {})) {
  for (const m of METHODS) if (item[m]) ops.push({ path, method: m.toUpperCase(), op: item[m] });
}

console.log(`${doc.info?.title ?? '(no title)'} ${doc.info?.version ?? ''}: ${ops.length} operations\n`);
if (!doc.info?.description || doc.info.description.length < 60) fail('info.description is missing or too short to say anything useful');
if (!doc.paths || Object.keys(doc.paths).some((p) => p.includes('/debug'))) fail('a /debug path is in the public document');
if (doc.components?.securitySchemes?.bearer?.scheme !== 'bearer') fail('the bearer security scheme is missing (Authorize would not appear, and Try it out would answer 401)');
if (doc.components?.securitySchemes?.['api-key']) fail('the old api-key scheme is still in the document (Day 61 removes it)');
for (const needed of ['/api/v1/auth/register', '/api/v1/auth/login', '/api/v1/auth/refresh', '/api/v1/auth/me']) {
  if (!doc.paths?.[needed]) fail(`${needed} is missing from the document`);
}

for (const { path, method, op } of ops) {
  const where = `${method} ${path}`;
  const codes = Object.keys(op.responses ?? {});
  const problems = [];
  if (!op.summary || !/\s/.test(op.summary)) problems.push('no real summary (a method name such as findAll is not one)');
  if (!op.tags?.length) problems.push('no tag');
  if (!codes.some((c) => c.startsWith('2'))) problems.push('no success response');
  if (!codes.some((c) => c.startsWith('4'))) problems.push('no documented failure');
  // login, refresh and logout are POSTs that create nothing: 200 / 204 is right for them
  const isAuthAction = /\/auth\/(login|refresh|logout)$/.test(path);
  const isImageReplacement = method === 'POST' && /\/image$/.test(path);
  if (method === 'POST' && !isAuthAction && !isImageReplacement && !codes.includes('201')) problems.push('a POST should document 201');
  if (isImageReplacement && !codes.includes('200')) problems.push('image replacement should document its explicit 200 response');
  // Day 61: a padlock and a documented 401 go together. One without the other is a lie.
  // (login and refresh document a 401 about CREDENTIALS, not about a missing token, and have no padlock)
  const isPublicAuth = /\/auth\/(register|login|refresh)$/.test(path);
  if (!isPublicAuth && codes.includes('401') && !op.security) problems.push('documents a 401 but has no security requirement (no padlock)');
  if (op.security && !codes.includes('401')) problems.push('has a padlock but does not document the 401');
  if (/\/orders/.test(path) && !op.security) problems.push('everything under /orders needs a token');
  // Day 62: a protected route that CHANGES something has a role rule, so a client must be told about the 403
  if (method !== 'GET' && op.security && !/\/auth\//.test(path) && !codes.includes('403')) problems.push('a protected write has role rules but does not document the 403');
  if (/\/auth\/(register|login|refresh)$/.test(path) && op.security) problems.push('this endpoint is public: it must not have a padlock');
  if (path.includes('{') && !codes.includes('404')) problems.push('has a path parameter but no 404');
  console.log(`${problems.length ? 'FAIL' : 'PASS'}  ${where.padEnd(52)} ${codes.join(' ')}`);
  problems.forEach((p) => { failed += 1; console.log('        - ' + p); });
}

// Criterion 5 in miniature: every field of the request body that a reader fills in needs an example
for (const name of ['RegisterDto', 'LoginDto', 'RefreshDto', 'CreateOrderDto', 'CreateRestaurantDto', 'UpdateStatusDto', 'UpdateDishDto']) {
  const props = doc.components?.schemas?.[name]?.properties;
  if (!props) { fail(`schema ${name} is missing`); continue; }
  const bare = Object.entries(props).filter(([, p]) => p.example === undefined).map(([k]) => k);
  console.log(`${bare.length ? 'FAIL' : 'PASS'}  ${name}: every field has an example${bare.length ? ' (missing: ' + bare.join(', ') + ')' : ''}`);
  if (bare.length) failed += 1;
}

console.log(failed === 0 ? '\nall checks passed' : `\n${failed} problem(s)`);
process.exit(failed === 0 ? 0 : 1);
