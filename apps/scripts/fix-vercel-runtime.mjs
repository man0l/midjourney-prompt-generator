// @astrojs/vercel 7.x (the last version supporting Astro 4) only knows Node 18/20.
// On any newer Node it writes "nodejs18.x" into each function's .vc-config.json,
// which Vercel rejects (Node 18 and 20 are both disabled for deployments).
// This rewrites the runtime to match the Node version the build actually ran on.
// Remove once the project is on Astro 5+ with @astrojs/vercel 8+.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const runtime = `nodejs${process.versions.node.split('.')[0]}.x`;
const functionsDir = join(process.cwd(), '.vercel', 'output', 'functions');

if (!existsSync(functionsDir)) {
  console.log('[fix-vercel-runtime] no .vercel/output/functions — nothing to do');
  process.exit(0);
}

for (const entry of readdirSync(functionsDir)) {
  const cfgPath = join(functionsDir, entry, '.vc-config.json');
  if (!existsSync(cfgPath)) continue;
  const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
  if (cfg.runtime && cfg.runtime !== runtime) {
    console.log(`[fix-vercel-runtime] ${entry}: ${cfg.runtime} -> ${runtime}`);
    cfg.runtime = runtime;
    writeFileSync(cfgPath, JSON.stringify(cfg, null, '\t') + '\n');
  }
}
