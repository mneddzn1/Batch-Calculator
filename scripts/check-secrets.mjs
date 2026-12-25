// Stops the push if a key, a password or a filled-in .env file is in the repository.
// Run it with: npm run secrets
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter((f) => f && existsSync(f));
const PATTERNS = {
  'Supabase secret key': /sb_secret_[A-Za-z0-9_-]{10,}/,
  'Google client secret': /GOCSPX-[A-Za-z0-9_-]{10,}/,
  'Google API key': /AIza[A-Za-z0-9_-]{30,}/,
  'GitHub token': /gh[pousr]_[A-Za-z0-9]{30,}/,
  'login token (JWT)': /eyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}\./,
  'private key': /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  'AI key': /\bsk-[A-Za-z0-9_-]{24,}/,
};
const found = [];
for (const file of files) {
  const name = file.split('/').at(-1);
  if (/^\.env/.test(name) && name !== '.env.example') { found.push(`${file}: .env files must stay on your computer`); continue; }
  const text = readFileSync(file, 'utf8');
  if (name === '.env.example') {
    for (const line of text.split('\n')) if (/^\s*[A-Z_]+=\s*\S/.test(line)) found.push(`${file}: ${line.split('=')[0]} has a value, leave it empty`);
  }
  for (const [what, pattern] of Object.entries(PATTERNS)) if (pattern.test(text)) found.push(`${file}: looks like a ${what}`);
}
if (found.length) { console.error(`Secrets found:\n- ${found.join('\n- ')}`); process.exit(1); }
console.log(`No secrets in ${files.length} files.`);
