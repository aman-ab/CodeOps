// Build first, then boot the compiled Nest application in export-only mode.
// This works on Windows PowerShell and POSIX shells without shell-specific env syntax.
import { spawnSync } from 'node:child_process';

const result = spawnSync(process.execPath, ['dist/main.js'], {
  stdio: 'inherit',
  env: { ...process.env, EXPORT_OPENAPI: '1' },
});

if (result.error) throw result.error;
process.exit(result.status ?? 1);
