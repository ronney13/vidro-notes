// stdout-update@4.1.1 is published with dist/ but its entry points say lib/.
// node-llama-cpp imports "stdout-update/lib/index.js" directly, so a fresh
// install crashes. Copy dist -> lib for every installed copy (idempotent).
import fs from 'node:fs';
import path from 'node:path';

const candidates = [
  'node_modules/stdout-update',
  'node_modules/node-llama-cpp/node_modules/stdout-update',
  'node_modules/ipull/node_modules/stdout-update',
];

for (const relative of candidates) {
  const dir = path.resolve(relative);
  const dist = path.join(dir, 'dist');
  const lib = path.join(dir, 'lib');
  if (!fs.existsSync(dist) || fs.existsSync(lib)) continue;
  fs.cpSync(dist, lib, { recursive: true });
  console.log(`[fix] stdout-update: dist -> lib (${relative})`);
}
