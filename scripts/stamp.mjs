// Writes the version shown in the sound check: how many commits there will be, and today's date.
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
const n = Number(execSync('git rev-list --count HEAD', { cwd: join(import.meta.dirname, '..') })) + 1;
const day = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/Los_Angeles' });
writeFileSync(join(import.meta.dirname, '../src/version.ts'), `// Written by scripts/stamp.mjs before each release.\nexport const VERSION = 'Build ${n}, ${day}';\n`);
console.log(`Build ${n}`);
