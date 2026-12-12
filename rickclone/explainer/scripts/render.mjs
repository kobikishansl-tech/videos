// Render a film to out/<film>/<name>.mp4 (picture only; scripts/mix.py adds the sound).
//   node scripts/render.mjs --id Mill --name draft1 [--film mill] [--quality 1] [--scale 1] [--from 0 --to 300] [--nocaps]
// --id is the composition (required: a missing id used to render the worked example without a word). --film is the
// folder under out/ (default: the id in lower case, the film's folder under src/films/ by convention).
// quality 1 renders each shot's motion blur (slower); 0 is one subframe a frame. Measure at scale 1: half-size
// drafts look brighter and sharper than the real thing. --from/--to render a frame range (30 fps) for a quick look.
// The first render downloads Remotion's headless browser (about 130 MB) once.
import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

const args = process.argv.slice(2);
const opt = (name, d) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : d;
};
const id = opt('--id', null);
if (!id) {
  console.error('Say which film: --id <composition id>, as in src/films/<name>/index.ts (the worked example is Mill).');
  process.exit(2);
}
try {
  const inputProps = { film: id, quality: Number(opt('--quality', 1)), scale: Number(opt('--scale', 1)), captions: !args.includes('--nocaps'), audio: false };
  const dir = path.resolve('out', opt('--film', id.toLowerCase()));
  fs.mkdirSync(dir, { recursive: true });
  const output = path.join(dir, `${opt('--name', 'draft')}.mp4`);
  // FIX PASS 2 QA sidecar: the rig's projected head boxes per frame (see Film.tsx QA_HEAD lines)
  const manifest = path.join(dir, `${opt('--name', 'draft')}.qa_head.jsonl`);
  let mf = null;
  const openManifest = () => {
    if (mf) return mf;
    mf = fs.openSync(manifest, 'w');
    fs.writeSync(mf, JSON.stringify({ f: -1, renderW, heads: [] }) + '\n');
    return mf;
  };
  const onBrowserLog = (log) => {
    const t = typeof log === 'string' ? log : log?.text ?? '';
    const i = t.indexOf('QA_HEAD ');
    if (i < 0) return;
    fs.writeSync(openManifest(), t.slice(i + 8).trim() + '\n');
  };
  const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), publicDir: path.resolve('public') });
  // sandbox: use an external headless chromium when provided (no Chrome for Testing download)
  const browserExecutable = process.env.REMOTION_CHROME || undefined;
  const chromiumOptions = { gl: process.env.REMOTION_GL || 'angle' };
  const composition = await selectComposition({ browserExecutable, serveUrl, id, inputProps, chromiumOptions });
  // FIX PASS 2 round 10: the manifest header records the RENDER width the browser drew at
  // (composition.width * scale). qa.py needs it: draft renders (--scale 0.5) emit boxes in
  // 540-space while the mp4 container is 1080x1920, and the old `scale = 1080/W` guess
  // (=1 for the upscaled draft) measured dark wall instead of the head - 55 false
  // flat-face frames on draft16. Full-res renders keep working via the same header.
  const renderW = Math.round((composition.width ?? 1080) * inputProps.scale);
  const from = opt('--from', null);
  const to = opt('--to', null);
  const t0 = Date.now();
  let last = -1;
  await renderMedia({
    browserExecutable,
    serveUrl,
    composition,
    codec: 'h264',
    crf: 16,
    outputLocation: output,
    inputProps,
    chromiumOptions,
    onBrowserLog,
    concurrency: Number(opt('--concurrency', 2)),
    timeoutInMilliseconds: 180000,
    frameRange: from !== null ? [Number(from), Number(to ?? composition.durationInFrames - 1)] : null,
    onProgress: ({ progress }) => {
      const p = Math.floor(progress * 20);
      if (p !== last) {
        last = p;
        process.stdout.write(`${p * 5}% `);
      }
    },
  });
  if (mf) fs.closeSync(mf); else fs.closeSync(openManifest());
  console.log(`\n${output} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} catch (err) {
  // a failed render must stop the loop's next step (the mix), loudly
  console.error(`\nRENDER FAILED: ${err?.stack || err}`);
  process.exit(1);
}
