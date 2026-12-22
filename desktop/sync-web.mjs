import { cpSync, existsSync, rmSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const desktopDir = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(desktopDir, '..');
const distDir = resolve(rootDir, 'dist');
const targetDir = resolve(desktopDir, 'app');
const skipBuild = process.argv.includes('--skip-build');

if (!skipBuild) {
  console.log('[desktop] Building web app in project root...');
  execSync('npm run build', { cwd: rootDir, stdio: 'inherit' });
}

if (!existsSync(distDir)) {
  console.error('[desktop] Error: ../dist directory not found. Run `npm run build` in the project root first.');
  process.exit(1);
}

rmSync(targetDir, { recursive: true, force: true });
cpSync(distDir, targetDir, { recursive: true });
console.log('[desktop] Synced ../dist -> ./app successfully.');
