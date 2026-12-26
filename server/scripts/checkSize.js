const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const MAX_MAIN_CHUNK_KB = 220;

/**
 * Evaluate built client asset sizes against the gzipped main chunk budget.
 * Exported for unit testing.
 */
function evaluateBundleSize(assetsDir, maxMainKb = MAX_MAIN_CHUNK_KB) {
  if (!fs.existsSync(assetsDir)) {
    throw new Error(`Build directory not found: ${assetsDir}. Run npm run build first.`);
  }

  const files = fs
    .readdirSync(assetsDir)
    .filter((f) => f.endsWith('.js') || f.endsWith('.css'))
    .sort();

  const chunks = files.map((file) => {
    const fullPath = path.join(assetsDir, file);
    const raw = fs.readFileSync(fullPath);
    const gz = zlib.gzipSync(raw, { level: 9 });
    const rawKb = Math.round((raw.length / 1024) * 100) / 100;
    const gzipKb = Math.round((gz.length / 1024) * 100) / 100;
    const isMain = /^index-.*\.js$/i.test(file);
    return { file, rawKb, gzipKb, isMain };
  });

  const mainChunks = chunks.filter((c) => c.isMain);
  const largestMain = mainChunks.reduce(
    (max, c) => (c.gzipKb > max ? c.gzipKb : max),
    0
  );

  const ok = mainChunks.length > 0 && largestMain <= maxMainKb;
  return { ok, maxMainKb, largestMainKb: largestMain, chunks };
}

if (require.main === module) {
  const assetsDir = path.resolve(__dirname, '../../client/dist/assets');
  try {
    const result = evaluateBundleSize(assetsDir, MAX_MAIN_CHUNK_KB);
    console.log('LaunchPad client bundle sizes:');
    for (const c of result.chunks) {
      const tag = c.isMain ? ' [MAIN]' : '';
      console.log(`  ${c.file}${tag}: ${c.rawKb.toFixed(2)} kB raw | ${c.gzipKb.toFixed(2)} kB gzip`);
    }
    console.log(
      `Main chunk gzip: ${result.largestMainKb.toFixed(2)} kB / ${result.maxMainKb} kB budget`
    );
    if (!result.ok) {
      console.error(`ERROR: Main chunk exceeds ${result.maxMainKb} kB gzipped budget (or missing).`);
      process.exit(1);
    }
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

module.exports = {
  MAX_MAIN_CHUNK_KB,
  evaluateBundleSize,
};
