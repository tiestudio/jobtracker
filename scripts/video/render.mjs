// Renders the explainer video frame by frame on a virtual clock.
//
//   node render.mjs --url http://localhost:8766/video.html --out DIR [--stills 5,30.5] [--fps 30]
//
// Writes to DIR: job-tracker-explainer-clean.mp4, job-tracker-explainer-captions.mp4,
// job-tracker-explainer.srt and voiceover-script.md. With --stills it only
// saves PNGs of those moments (fast check, no video).
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]);
  return acc;
}, []));
const URL_ = args.url || 'http://localhost:8766/video.html';
const OUT = args.out || join(HERE, 'out');
const FPS = Number(args.fps || 30);
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const puppeteer = (await import(process.env.PUPPETEER || 'puppeteer-core')).default;
const { CAPTIONS, DURATION } = await import(pathToFileURL(join(HERE, 'captions.js')).href);
const stills = args.stills ? String(args.stills).split(',').map(Number) : null;
const until = args.until ? Number(args.until) : DURATION;
mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--hide-scrollbars', '--force-device-scale-factor=1', '--force-color-profile=srgb', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
});

function ff(argv) {
  const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...argv], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => p.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exited ' + c)))));
  return { p, done };
}

// ------------------------------------------------------------ main pass
async function renderFrames() {
  const page = await browser.newPage();
  page.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text()); });
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));
  await page.evaluateOnNewDocument(readFileSync(join(HERE, 'vclock.js'), 'utf8'));
  await page.goto(URL_, { waitUntil: 'load' });
  await page.evaluate(() => window.__ready);
  const cdp = await page.createCDPSession();
  const shot = async (format) => Buffer.from((await cdp.send('Page.captureScreenshot', { format, quality: format === 'jpeg' ? 95 : undefined, optimizeForSpeed: true })).data, 'base64');

  const total = Math.round(until * FPS);
  let enc = null;
  if (!stills) {
    enc = ff(['-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart',
      join(OUT, 'job-tracker-explainer-clean.mp4')]);
  }
  const want = new Set((stills || []).map((s) => Math.round(s * FPS)));
  const last = stills ? Math.max(...want) : total - 1;
  const t0 = Date.now();
  for (let f = 0; f <= last; f++) {
    await page.evaluate((t) => window.__step(t), f / FPS);
    if (enc) {
      const buf = await shot('jpeg');
      if (!enc.p.stdin.write(buf)) await new Promise((r) => enc.p.stdin.once('drain', r));
    } else if (want.has(f)) {
      const name = `still-${(f / FPS).toFixed(2)}.png`;
      writeFileSync(join(OUT, name), await shot('png'));
      console.log('wrote', name);
    }
    if (f % (FPS * 5) === 0) process.stdout.write(`\r  t=${(f / FPS).toFixed(0)}s / ${(last / FPS).toFixed(0)}s  (${((Date.now() - t0) / 1000).toFixed(0)}s elapsed)`);
  }
  process.stdout.write('\n');
  if (enc) { enc.p.stdin.end(); await enc.done; }
  await page.close();
}

// ------------------------------------------------------------ captions
async function captionImages(dir) {
  const page = await browser.newPage();
  const files = [];
  for (const [i, c] of CAPTIONS.entries()) {
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
      html,body{margin:0;width:1920px;height:1080px;background:transparent;}
      body{font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",system-ui,sans-serif;-webkit-font-smoothing:antialiased;}
      .wrap{position:absolute;left:0;right:0;bottom:46px;display:flex;justify-content:center;}
      .cap{max-width:1400px;padding:14px 28px;border-radius:16px;background:rgba(0,24,40,.82);color:#fff;font-size:40px;font-weight:600;
           line-height:1.3;text-align:center;letter-spacing:-.005em;box-shadow:0 10px 30px rgba(0,0,0,.25);}
    </style></head><body><div class="wrap"><div class="cap"></div></div></body></html>`);
    await page.$eval('.cap', (el, text) => (el.textContent = text), c.text);
    const file = join(dir, `cap-${String(i).padStart(2, '0')}.png`);
    await page.screenshot({ path: file, omitBackground: true });
    files.push(file);
  }
  await page.close();
  return files;
}

async function burnCaptions(files) {
  const inputs = ['-i', join(OUT, 'job-tracker-explainer-clean.mp4')];
  const chain = [];
  let prev = '0:v';
  CAPTIONS.forEach((c, i) => {
    const d = (c.e - c.s).toFixed(3);
    inputs.push('-loop', '1', '-framerate', String(FPS), '-t', d, '-i', files[i]);
    const fo = Math.max(0, c.e - c.s - 0.2).toFixed(3);
    chain.push(`[${i + 1}:v]format=rgba,fade=t=in:st=0:d=0.2:alpha=1,fade=t=out:st=${fo}:d=0.2:alpha=1,setpts=PTS-STARTPTS+${c.s}/TB[c${i}]`);
    chain.push(`[${prev}][c${i}]overlay=0:0:eof_action=pass[v${i}]`);
    prev = `v${i}`;
  });
  const { done } = ff([...inputs, '-filter_complex', chain.join(';'), '-map', `[${prev}]`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart',
    join(OUT, 'job-tracker-explainer-captions.mp4')]);
  await done;
}

const ts = (s, sep) => {
  const ms = Math.round(s * 1000);
  const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60, r = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}${sep}${String(r).padStart(3, '0')}`;
};
function writeSrt() {
  const srt = CAPTIONS.map((c, i) => `${i + 1}\n${ts(c.s, ',')} --> ${ts(c.e, ',')}\n${c.text}\n`).join('\n');
  writeFileSync(join(OUT, 'job-tracker-explainer.srt'), srt);
}

// ------------------------------------------------------------ go
await renderFrames();
if (!stills) {
  const tmp = join(OUT, '.captions');
  mkdirSync(tmp, { recursive: true });
  await burnCaptions(await captionImages(tmp));
  rmSync(tmp, { recursive: true, force: true });
  writeSrt();
}
await browser.close();
console.log('done →', OUT);
