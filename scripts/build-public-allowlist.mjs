#!/usr/bin/env node
/**
 * Builds a clean, public-only deployment staging directory from config/public-allowlist.json.
 * Guarantees internal docs, financial models, security audits, db schemas, tests,
 * enterprise agents, ops-dashboard.html, and .git metadata never ship to public hosting.
 */
import { readFileSync, mkdirSync, cpSync, rmSync, existsSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const OUT_DIR = process.argv[2] || '/tmp/vinceai-public-dist';
const allowlist = JSON.parse(readFileSync(join(ROOT, 'config/public-allowlist.json'), 'utf8'));

if (existsSync(OUT_DIR)) rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(OUT_DIR, { recursive: true });

for (const rel of allowlist.includeFiles) {
  const src = join(ROOT, rel);
  const dst = join(OUT_DIR, rel);
  mkdirSync(dirname(dst), { recursive: true });
  cpSync(src, dst);
}

for (const dir of allowlist.includeDirectories) {
  cpSync(join(ROOT, dir), join(OUT_DIR, dir), { recursive: true });
}

// Remove private ops-dashboard.js from public assets/js
const privJs = join(OUT_DIR, 'assets/js/ops-dashboard.js');
if (existsSync(privJs)) rmSync(privJs);

console.log(`Public allowlist build complete: ${OUT_DIR}`);
