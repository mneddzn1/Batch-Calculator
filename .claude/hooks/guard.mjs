// Before Claude changes a file: some files are off limits.
import { readFileSync } from 'node:fs';

const { tool_input: input = {} } = JSON.parse(readFileSync(0, 'utf8'));
const file = String(input.file_path ?? '').replaceAll('\\', '/');
const name = file.split('/').at(-1);
const stop = (why) => { console.error(why); process.exit(2); };

if (/^\.env/.test(name) && name !== '.env.example') stop('.env files hold real keys. The owner edits them by hand.');
if (/supabase\/migrations\/2026122[345]/.test(file)) stop('This migration already runs on the live database. Add a new file in supabase/migrations instead.');
