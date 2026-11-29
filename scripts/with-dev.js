#!/usr/bin/env node
// Runs a command against the DEV Supabase project instead of the real one.
//   npm run dev            → Expo dev server (scan with Expo Go) using dev data
//   node scripts/with-dev.js <command…>
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const dev = require(path.join(__dirname, '..', 'config', 'dev.json'));

const env = { ...process.env };
for (const [k, v] of Object.entries(dev)) if (!k.startsWith('_')) env[k] = v;

const [cmd, ...args] = process.argv.slice(2);
if (!cmd) {
  console.error('Usage: node scripts/with-dev.js <command> [args…]');
  process.exit(1);
}
console.log(`Using DEV Supabase: ${env.EXPO_PUBLIC_SUPABASE_URL}`);
const r = spawnSync(cmd, args, { stdio: 'inherit', env, shell: process.platform === 'win32' });
process.exit(r.status ?? 1);
