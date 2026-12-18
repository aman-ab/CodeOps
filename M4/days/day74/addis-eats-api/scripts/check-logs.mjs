// Usage: node scripts/check-logs.mjs <server.log> <proofReqId> <echoReqId> <secret> [<secret> ...]
// Reads what the SERVER wrote to stdout and checks the Day 60 acceptance criteria 1 to 3.
import { readFileSync } from 'node:fs';

const [file, proofId, echoId, ...secrets] = process.argv.slice(2);
if (!file || !proofId || !echoId || secrets.length === 0) {
  console.error('usage: check-logs.mjs <server.log> <proofReqId> <echoReqId> <secret...>');
  process.exit(2);
}

const text = readFileSync(file, 'utf8');
const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
let failed = 0;
const check = (ok, title, detail = '') => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${title}${!ok && detail ? '\n        ' + detail : ''}`);
};

// 1 - every line is exactly one JSON object
const parsed = [];
const notJson = [];
for (const line of lines) {
  try {
    const obj = JSON.parse(line);
    if (obj !== null && typeof obj === 'object' && !Array.isArray(obj)) parsed.push(obj);
    else notJson.push(line);
  } catch {
    notJson.push(line);
  }
}
check(lines.length > 0 && notJson.length === 0, `1  every line is one JSON object (${parsed.length} lines)`,
  notJson.length ? `first line that is not JSON: ${notJson[0].slice(0, 100)}\n        (run "npm run build && node dist/main.js", not "nest start": the CLI prints its own messages)` : '');

// 2 - one order request is traceable from arrival through the completed BullMQ job.
const mine = parsed.filter((o) => o.reqId === proofId);
const messages = mine.map((o) => o.msg);
const requiredMessages = ['request received', 'order created', 'job queued', 'request handled', 'background job completed'];
const missing = requiredMessages.filter((message) => !messages.includes(message));
check(missing.length === 0,
  `2  five request/job records share reqId "${proofId}" (${mine.length} lines: ${messages.join(' | ') || 'none'})`,
  `missing: ${missing.join(', ')}. The request id must be copied into the queue payload and logged by the worker.`);

// 3 - nothing secret reached the log, and the redaction demonstrably ran
const leaked = secrets.filter((s) => text.includes(s));
check(leaked.length === 0, '3  no secret, email or phone value appears anywhere in the log', leaked.length ? `found: ${leaked.join(', ')}` : '');
check(!text.includes('eyJ') && !text.includes('@') && !text.includes('+251'),
  '3a no JWT prefix, email marker or international phone prefix appears in any log line',
  'search the log for eyJ, @ and +251; do not log raw addresses or credentials');

const echo = parsed.find((o) => o.reqId === echoId && o.msg === 'debug echo');
const r = echo?.request;
check(
  !!r && r.headers?.authorization === '[redacted]' && r.headers?.['x-api-key'] === '[redacted]' && r.body?.phone === '[redacted]' && r.body?.password === '[redacted]' && r.body?.refreshToken === '[redacted]' && r.body?.email === '[redacted]',
  '3b redaction ran on authorization, x-api-key, phone, email, password and refreshToken',
  echo ? '' : 'no "debug echo" line found: is ENABLE_DEBUG_ROUTES=true, and did the requests reach the server?',
);

console.log(failed === 0 ? '\nall checks passed' : `\n${failed} check(s) failed`);
process.exit(failed === 0 ? 0 : 1);
