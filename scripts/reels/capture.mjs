// Server reel maker, step 1: a cloud browser opens each tour in reel mode, Meraki plans an orderly
// route and Matterport renders a 4K shot at every stop. Saves shots + branding layers to work/<id>-<shape>/.
// Usage: node scripts/reels/capture.mjs <tourId|all|missing> <vertical|square|landscape|all>
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const SITE = process.env.TOURS_SITE || 'https://tours.spacetwinz.com';
const [which = 'missing', shapeArg = 'vertical'] = process.argv.slice(2);
const SIZES = { vertical: [2160, 3840], square: [2160, 2160], landscape: [3840, 2160] };
const shapes = shapeArg === 'all' ? Object.keys(SIZES) : [shapeArg];
if (!shapes.every(s => SIZES[s])) throw Error('Unknown shape ' + shapeArg);

const spaces = JSON.parse(fs.readFileSync('call/spaces.json', 'utf8')).spaces || [];
let index = { reels: {} };
try { index = JSON.parse(fs.readFileSync('call/reels/index.json', 'utf8')); } catch {}
const jobs = [];
for (const s of spaces) for (const shape of shapes) {
  if (!/^[A-Za-z0-9]{6,20}$/.test(s.tourId)) continue;
  if (which === 'missing' && index.reels?.[s.tourId + ':' + shape]?.url) continue;
  if (which !== 'missing' && which !== 'all' && which !== s.tourId) continue;
  jobs.push({ s, shape });
}
console.log('Reels to make:', jobs.map(j => j.s.name + ' (' + j.shape + ')').join(', ') || 'none');
fs.writeFileSync('work-jobs.json', JSON.stringify(jobs.map(j => ({ tourId: j.s.tourId, name: j.s.name, shape: j.shape }))));
if (!jobs.length) process.exit(0);

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'] });
const failed = [];
for (const { s, shape } of jobs) {
  const dir = path.join('work', s.tourId + '-' + shape);
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('console', m => { if (m.type() === 'error') console.log('  [page]', m.text().slice(0, 160)); });
  try {
    console.log(`\n▶ ${s.name} (${shape})`);
    await page.goto(`${SITE}/?m=${encodeURIComponent(s.tourId)}&reel=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => window.reelReady && window.merakiReel, null, { timeout: 240000, polling: 1000 });
    const [w, h] = SIZES[shape];
    const plan = await page.evaluate(() => window.merakiReel.plan(8));
    console.log('  route:', plan.shots.length, 'shots');
    const shots = [];
    for (const [k, stop] of plan.shots.entries()) {
      const t0 = Date.now();
      const b64 = await page.evaluate(([stop, w, h]) => window.merakiReel.shoot(stop, w, h), [stop, w, h]);
      const file = `shot-${String(k).padStart(2, '0')}.jpg`;
      fs.writeFileSync(path.join(dir, file), Buffer.from(b64.split(',')[1], 'base64'));
      shots.push({ file, look: !!stop.look });
      console.log(`  shot ${k + 1}/${plan.shots.length} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    }
    const layers = await page.evaluate(async ([shape, name]) => (await import('/reel-core.js?v=5')).overlayLayers(shape, name), [shape, s.name]);
    for (const [part, url] of Object.entries(layers)) fs.writeFileSync(path.join(dir, part + '.png'), Buffer.from(url.split(',')[1], 'base64'));
    fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({ tourId: s.tourId, name: s.name, shape, w, h, shots }, null, 1));
  } catch (e) {
    console.log('  ✖ failed:', e.message.split('\n')[0]); failed.push(s.name + ' (' + shape + ')');
    fs.rmSync(dir, { recursive: true, force: true });
  }
  await page.close();
}
await browser.close();
if (failed.length) console.log('Not made:', failed.join(', '));
