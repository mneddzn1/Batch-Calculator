// After Claude changes code: check the types and run the tests. Claude sees what broke and fixes it.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const { tool_input: input = {} } = JSON.parse(readFileSync(0, 'utf8'));
if (!/\.(ts|tsx|js)$/.test(String(input.file_path ?? ''))) process.exit(0);
for (const command of ['npm run --silent typecheck', 'npm test --silent']) {
  try {
    execSync(command, { cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(), stdio: 'pipe', encoding: 'utf8' });
  } catch (e) {
    console.error(`${command} failed:\n${`${e.stdout}${e.stderr}`.slice(-3000)}`);
    process.exit(2);
  }
}
