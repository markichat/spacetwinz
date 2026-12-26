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
const listed = JSON.parse(fs.readFileSync('call/spaces.json', 'utf8')).spaces || [];
const pages = new Map();
for (const t of [...catalog, ...listed]) if (t.slug && t.tourId) pages.set(t.slug, t);
const reserved = new Set(['call', 'bots', 'tour', 'spaces', 'sample-house']);
for (const [slug, t] of pages) {
  if (!/^[a-z0-9-]{2,40}$/.test(slug) || reserved.has(slug) || !/^[A-Za-z0-9]{6,20}$/.test(t.tourId)) { console.warn('Skipping bad short address', slug); continue; }
  const j = v => JSON.stringify(v).replace(/</g, '\\u003c');
  const tag = `<script>window.ST_TOUR=${j(t.tourId)};window.ST_SLUG=${j(slug)};window.ST_NAME=${j(t.name || '')}</script>`;
  fs.mkdirSync(path.join(out, slug), { recursive: true });
  fs.writeFileSync(path.join(out, slug, 'index.html'), html.replace('<base href="/">', '<base href="/">\n' + tag));
}
// The owner app, dashboard and call page live at /call/ on the same site.
fs.cpSync('call', path.join(out, 'call'), { recursive: true });
const admin = path.join(out, 'call', 'admin.html');
fs.writeFileSync(admin, fs.readFileSync(admin, 'utf8').replaceAll('../tour/', '../'));
// Reels are stored as release files; tours.spacetwinz.com/reels/<file> sends the visitor to the download.
fs.writeFileSync(path.join(out, '_redirects'), '/reels/:file https://github.com/markichat/spacetwinz/releases/download/reels/:file 302\n');
fs.writeFileSync(path.join(out, '404.html'), '<meta charset="utf-8"><title>Space Twinz</title><p>Tour not found. <a href="https://spacetwinz.com/">Explore Space Twinz</a></p>');
console.log('Built', out, 'with', [...pages.keys()].map(s => '/' + s + '/').join(' '));

// Public discovery is separate from direct tour availability.
const visible = listed.filter(s => s.includeOnWebsite === true && pages.get(s.slug) === s &&
  !reserved.has(s.slug) && /^[a-z0-9-]{2,40}$/.test(s.slug) && /^[A-Za-z0-9]{6,20}$/.test(s.tourId))
  .map(({name,where,tourId,slug,websiteCategory,websitePoint,includeOnWebsite}) =>
    ({name,where,tourId,slug,websiteCategory,websitePoint,includeOnWebsite}));
fs.writeFileSync(path.join(out,'website.json'),JSON.stringify({spaces:visible}));
fs.appendFileSync(path.join(out,'_headers'),'\n/website.json\n  Access-Control-Allow-Origin: *\n  Cache-Control: no-store\n');
