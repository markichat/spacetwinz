// Run by .github/workflows/tours-site.yml on every change.
// Builds the tours.spacetwinz.com site (Cloudflare Pages project "spacetwinz-tours") from tour/.
// Short addresses: tours.spacetwinz.com/<slug>/ for every tour in the catalog in tour/property.js.
import fs from 'node:fs';
import path from 'node:path';

const out = 'dist';
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync('tour', out, { recursive: true });

// Pages live at the site root and in /<slug>/ folders, so every file is loaded from "/".
const indexFile = path.join(out, 'index.html');
let html = fs.readFileSync(indexFile, 'utf8');
if (!html.includes('<base href="/">')) html = html.replace(/<head>/i, '<head>\n<base href="/">');
fs.writeFileSync(indexFile, html);

// The list of spaces and their call numbers (managed in the dashboard).
fs.copyFileSync('call/spaces.json', path.join(out, 'spaces.json'));

const catalog = JSON.parse(fs.readFileSync('tour/property.js', 'utf8').match(/const catalog=(\[.*?\]);/s)[1]);
for (const t of catalog) {
  if (!/^[a-z0-9-]+$/.test(t.slug)) throw Error('Bad slug ' + t.slug);
  fs.mkdirSync(path.join(out, t.slug), { recursive: true });
  fs.writeFileSync(path.join(out, t.slug, 'index.html'), html);
}
// The owner app, dashboard and call page live at /call/ on the same site.
fs.cpSync('call', path.join(out, 'call'), { recursive: true });
const admin = path.join(out, 'call', 'admin.html');
fs.writeFileSync(admin, fs.readFileSync(admin, 'utf8').replaceAll('../tour/', '../'));
fs.writeFileSync(path.join(out, '404.html'), '<meta charset="utf-8"><title>Space Twinz</title><p>Tour not found. <a href="https://spacetwinz.com/">Explore Space Twinz</a></p>');
console.log('Built', out, 'with', catalog.map(t => '/' + t.slug + '/').join(' '));
