// Day 61, criterion 5. `git log -p | grep -i secret` only finds the WORD (the variable names are
// everywhere). This looks for the VALUES in your own .env: in every tracked file and in the whole history.
//   node scripts/check-no-secrets.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const run = (args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
let failed = 0;
const check = (ok, t, d = '') => { if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}${!ok && d ? '\n        ' + d : ''}`); };

if (!existsSync('.env')) { console.error('no .env here: nothing to look for. Create one from .env.example first.'); process.exit(2); }

// the values worth looking for: anything that looks like a secret, 8+ characters
const secrets = readFileSync('.env', 'utf8').split(/\r?\n/)
  .filter((l) => /^\s*[A-Z0-9_]*(SECRET|KEY|PASSWORD|TOKEN)[A-Z0-9_]*\s*=/.test(l))
  .map((l) => ({ name: l.split('=')[0].trim(), value: l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '') }))
  .filter((s) => s.value.length >= 8);
console.log(`looking for ${secrets.length} secret value(s) from .env: ${secrets.map((s) => s.name).join(', ') || '(none)'}\n`);

let tracked, history;
try { tracked = run(['ls-files']).split('\n').filter(Boolean); history = run(['log', '-p', '--all']); }
catch { console.error('not a git repository (or no commits yet)'); process.exit(2); }

check(!tracked.includes('.env'), '1  .env is not tracked', 'run: git rm --cached .env   and add .env to .gitignore');
for (const s of secrets) {
  check(!history.includes(s.value), `2  the value of ${s.name} appears nowhere in git history`,
    'it is in the history: ROTATE it (make a new one) and rewrite history; deleting the file does not remove it');
}
for (const f of tracked) {
  let text = ''; try { text = readFileSync(f, 'utf8'); } catch { continue; }
  for (const s of secrets) if (text.includes(s.value)) check(false, `3  ${s.name} value found in tracked file ${f}`);
}
console.log(failed === 0 ? '\nclean' : `\n${failed} problem(s)`);
process.exit(failed === 0 ? 0 : 1);
